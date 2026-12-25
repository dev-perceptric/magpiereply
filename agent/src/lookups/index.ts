import { createHmac, timingSafeEqual } from 'node:crypto';
import { configured, markFailed, type AppsDeps } from '../apps.js';
import { ComposioError, isActive } from '../composio.js';
import { ConnectorError, enabledConnectors, runConnector } from './custom.js';
import { enabledHubspotLookups, HUBSPOT_TOOLS, isHubspotLookup, runHubspotLookup, type HubspotLookup } from './hubspot.js';

// Lookups are read-only questions about one signed-in customer, answered here rather than in the brain. The brain gets
// their names and a pass; the pass, signed by us, says which team and which email. So neither the model nor the brain
// can look up anyone else, and the keys never leave this service.

export const TOOL_PREFIX = 'lookup__';
const MAX_RESULT_CHARS = 4000;
// Longer than any turn takes.
const PASS_MINUTES = 10;
const FAILED = { error: 'lookup_failed', say: "Say you can't see that right now and offer a person." };

export interface LookupTool {
  name: string;
  title: string;
  description: string;
}

export interface TurnLookups {
  url: string;
  token: string;
  tools: LookupTool[];
}

interface HubspotConnection {
  id: number;
  accountId: string;
  lookups: HubspotLookup[];
}

async function hubspotFor(deps: AppsDeps, teamId: number): Promise<HubspotConnection | null> {
  if (!configured(deps, 'hubspot')) return null;
  const found = await deps.db.query<{ id: string; external_id: string; enabled_lookups: string[] | null }>(
    `select id, external_id, enabled_lookups from agent.connections
     where team_id = $1 and provider = 'hubspot' and status = 'connected' and external_id is not null`,
    [teamId],
  );
  const row = found.rows[0];
  return row ? { id: Number(row.id), accountId: row.external_id, lookups: enabledHubspotLookups(row.enabled_lookups) } : null;
}

function connectorToolName(connector: { id: number; name: string }): string {
  const slug = connector.name.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 40);
  return `${TOOL_PREFIX}${slug || 'custom'}_${connector.id}`;
}

// Every lookup the team turned on. Voice agents name these in their instructions; chat gets them with a pass.
export async function lookupTools(deps: AppsDeps, teamId: number): Promise<LookupTool[]> {
  const hubspot = await hubspotFor(deps, teamId);
  const connectors = await enabledConnectors(deps, teamId);
  return [
    ...(hubspot?.lookups ?? []).map(key => ({ name: `${TOOL_PREFIX}hubspot_${key}`, ...HUBSPOT_TOOLS[key] })),
    ...connectors.map(connector => ({
      name: connectorToolName(connector),
      title: connector.name,
      description: `The signed-in customer's record in "${connector.name}". Use it for: ${connector.purpose} Takes no input.`,
    })),
  ];
}

function sign(deps: AppsDeps, payload: string): Buffer {
  const key = createHmac('sha256', Buffer.from(deps.encryptionKey, 'base64')).update('lookup-pass').digest();
  return createHmac('sha256', key).update(payload).digest();
}

function passFor(deps: AppsDeps, teamId: number, email: string): string {
  const payload = Buffer.from(JSON.stringify({ teamId, email, until: Date.now() + PASS_MINUTES * 60_000 })).toString('base64url');
  return `${payload}.${sign(deps, payload).toString('base64url')}`;
}

export function readPass(deps: AppsDeps, pass: string): { teamId: number; email: string } | null {
  const [payload = '', signature = ''] = pass.split('.');
  const given = Buffer.from(signature, 'base64url');
  const expected = sign(deps, payload);
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;
  const { teamId, email, until } = JSON.parse(Buffer.from(payload, 'base64url').toString()) as { teamId: number; email: string; until: number };
  return Date.now() < until ? { teamId, email } : null;
}

// What the brain may look up in this turn. Nothing for a customer who hasn't proved who they are.
export async function lookupsForTurn(deps: AppsDeps, teamId: number, customer: { email?: string | null; verified: boolean }): Promise<TurnLookups | undefined> {
  if (!customer.verified || !customer.email) return undefined;
  const tools = await lookupTools(deps, teamId);
  if (tools.length === 0) return undefined;
  // INTERNAL_URL is this service's address on the servers' private network; the public one works too.
  const url = new URL('/lookups/run', deps.env.INTERNAL_URL || deps.publicUrl).toString();
  return { url, token: passFor(deps, teamId, customer.email), tools };
}

export type LookupAnswer = { result: string } | { error: string; say: string };

function answerOf(record: unknown): LookupAnswer {
  if (record === null) return { error: 'no_record', say: "There is no record under the customer's signed-in email." };
  return { result: JSON.stringify(record).slice(0, MAX_RESULT_CHARS) };
}

// HubSpot's record for one customer. When the sign-in is gone, the app is marked failed so the team sees it.
export async function hubspotRecord(deps: AppsDeps, teamId: number, lookup: HubspotLookup, email: string): Promise<unknown> {
  const hubspot = await hubspotFor(deps, teamId);
  if (!hubspot) throw new ConnectorError('Connect HubSpot first.');
  try {
    return await runHubspotLookup(deps, { teamId, accountId: hubspot.accountId }, lookup, email);
  } catch (error) {
    console.error(`[lookups] HubSpot ${lookup} failed for team ${teamId}:`, (error as Error).message);
    if (error instanceof ComposioError && (await isActive(deps, hubspot.accountId).catch(() => true)) === false) {
      await markFailed(deps, hubspot.id, 'The sign-in expired. Connect again.');
      throw new ConnectorError('The HubSpot sign-in expired. Connect again.');
    }
    throw new ConnectorError("HubSpot didn't answer. Try again.");
  }
}

// Runs one lookup by the name the model used. The email is the pass's; nothing the model says can change it.
export async function runLookup(deps: AppsDeps, pass: { teamId: number; email: string }, tool: string): Promise<LookupAnswer> {
  // Checked again here, so a lookup turned off during the turn stays off.
  const known = (await lookupTools(deps, pass.teamId)).some(offered => offered.name === tool);
  if (!known) return { error: 'not_allowed', say: "That lookup isn't available." };
  const key = tool.slice(`${TOOL_PREFIX}hubspot_`.length);
  try {
    if (tool.startsWith(`${TOOL_PREFIX}hubspot_`) && isHubspotLookup(key)) return answerOf(await hubspotRecord(deps, pass.teamId, key, pass.email));
    return answerOf(await runConnector(deps, pass.teamId, Number(tool.slice(tool.lastIndexOf('_') + 1)), pass.email));
  } catch (error) {
    if (error instanceof ConnectorError) return FAILED;
    throw error;
  }
}
