import { configured, markFailed, type AppsDeps } from '../apps.js';
import { ComposioError, isActive } from '../composio.js';
import { openPass, signPass } from '../pass.js';
import { proposeChange, changesIn, type ChangeTurn } from '../actions/change.js';
import { ConnectorError, enabledConnectors, runConnector, type ConnectorTool } from './custom.js';
import { EMAIL, MissingDetail, readValues, schemaOf } from './inputs.js';
import { keyAppLookup, keyAppTools, runKeyApp } from './key-apps.js';
import { enabledHubspotLookups, HUBSPOT_TOOLS, isHubspotLookup, runHubspotLookup, type HubspotLookup } from './hubspot.js';

// Questions about one signed-in customer, answered here rather than in the brain, and changes for them that a person
// approves first. The brain gets their names and a pass; the pass, signed by us, says which team and which email. So
// neither the model nor the brain can look up anyone else, and the keys never leave this service.

export const TOOL_PREFIX = 'lookup__';
const MAX_RESULT_CHARS = 4000;
const FAILED = { error: 'lookup_failed', say: "Say you can't see that right now and offer a person." };

export interface LookupTool {
  name: string;
  title: string;
  description: string;
  // The details Magpie asks the customer for. Left out when there are none.
  input_schema?: object;
  // Not about one customer, so someone who isn't signed in gets it too.
  for_everyone?: true;
}

export interface TurnLookups {
  url: string;
  token: string;
  tools: LookupTool[];
  // Where the changes this customer asked for in the conversation stand.
  open: string[];
}

// Which tools fit: phone calls take neither details nor changes, and a teammate makes changes themselves.
export type LookupUse = 'chat' | 'call' | 'staff';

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

function connectorTool(connector: ConnectorTool): LookupTool {
  const { name, purpose, method, inputs } = connector;
  const description =
    method === 'GET'
      ? `The signed-in customer's record in "${name}". Use it for: ${purpose}`
      : `Send the team a request to make this change for the signed-in customer: "${name}". Use it for: ${purpose} Call it only when the customer clearly asks for it. A teammate approves it first.`;
  return {
    name: connectorToolName(connector),
    title: name,
    description: inputs.length > 0 ? description : `${description} Takes no input.`,
    ...(inputs.length > 0 ? { input_schema: schemaOf(inputs) } : {}),
  };
}

function connectorsFor(use: LookupUse, connectors: ConnectorTool[]): ConnectorTool[] {
  if (use === 'chat') return connectors;
  return connectors.filter(({ method, inputs }) => method === 'GET' && (use === 'staff' || inputs.length === 0));
}

// Every lookup the team turned on. Voice agents name these in their instructions; chat gets them with a pass.
export async function lookupTools(deps: AppsDeps, teamId: number, use: LookupUse): Promise<LookupTool[]> {
  const hubspot = await hubspotFor(deps, teamId);
  const connectors = connectorsFor(use, await enabledConnectors(deps, teamId));
  return [
    ...(hubspot?.lookups ?? []).map(key => ({ name: `${TOOL_PREFIX}hubspot_${key}`, ...HUBSPOT_TOOLS[key] })),
    ...(await keyAppTools(deps, teamId))
      .filter(({ input_schema }) => use !== 'call' || !input_schema)
      .map(({ key, ...lookup }) => ({ name: `${TOOL_PREFIX}${key}`, ...lookup })),
    ...connectors.map(connectorTool),
  ];
}

const PASS_LABEL = 'lookup-pass';

export interface LookupPass {
  teamId: number;
  // Empty for someone who isn't signed in.
  email: string;
  use: LookupUse;
  // Missing in a try-out, where a change is only described.
  turn?: ChangeTurn;
}

function openTo(email: string, tools: LookupTool[]): LookupTool[] {
  return email ? tools : tools.filter(tool => tool.for_everyone);
}

export function readPass(deps: AppsDeps, pass: string): LookupPass | null {
  return openPass(deps.encryptionKey, PASS_LABEL, pass);
}

// What the brain may look up in this turn. A customer who hasn't proved who they are gets only what's open to everyone.
export async function lookupsForTurn(
  deps: AppsDeps,
  teamId: number,
  customer: { email?: string | null; verified: boolean },
  { use = 'chat', turn }: { use?: LookupUse; turn?: ChangeTurn } = {},
): Promise<TurnLookups | undefined> {
  const email = customer.verified && customer.email ? customer.email : '';
  const tools = openTo(email, await lookupTools(deps, teamId, use));
  if (tools.length === 0) return undefined;
  // INTERNAL_URL is this service's address on the servers' private network; the public one works too.
  const url = new URL('/lookups/run', deps.env.INTERNAL_URL || deps.publicUrl).toString();
  const pass: LookupPass = { teamId, email, use, turn };
  return { url, token: signPass(deps.encryptionKey, PASS_LABEL, pass), tools, open: turn && email ? await changesIn(deps.db, teamId, turn.conversationId, email) : [] };
}

export type LookupAnswer = { result: string } | { error: string; say: string } | { say: string; handoff?: { team: string | null; reason: string } };

function answerOf(record: unknown, hasInputs = false): LookupAnswer {
  if (record === null) {
    const say = hasInputs ? "Say you can't find that under their signed-in email, and ask them to check it." : "There is no record under the customer's signed-in email.";
    return { error: 'no_record', say };
  }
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
export async function runLookup(deps: AppsDeps, pass: LookupPass, tool: string, details: Record<string, unknown> = {}): Promise<LookupAnswer> {
  // Checked again here, so a lookup turned off during the turn stays off.
  const known = openTo(pass.email, await lookupTools(deps, pass.teamId, pass.use)).some(offered => offered.name === tool);
  if (!known) return { error: 'not_allowed', say: "That lookup isn't available." };
  const key = tool.slice(`${TOOL_PREFIX}hubspot_`.length);
  try {
    if (tool.startsWith(`${TOOL_PREFIX}hubspot_`) && isHubspotLookup(key)) return answerOf(await hubspotRecord(deps, pass.teamId, key, pass.email));
    const fromApp = keyAppLookup(tool.slice(TOOL_PREFIX.length));
    if (fromApp) return answerOf(await runKeyApp(deps, pass.teamId, fromApp, pass.email, details));
    const id = Number(tool.slice(tool.lastIndexOf('_') + 1));
    const connector = (await enabledConnectors(deps, pass.teamId)).find(enabled => enabled.id === id)!;
    const read = readValues(connector.inputs, details);
    if ('ask' in read) return { error: 'missing_detail', say: read.ask };
    const values = { ...read.values, [EMAIL]: pass.email };
    if (connector.method !== 'GET') return await proposeChange(deps, pass, connector, values);
    return answerOf(await runConnector(deps, pass.teamId, id, values), connector.inputs.length > 0);
  } catch (error) {
    if (error instanceof MissingDetail) return { error: 'missing_detail', say: error.message };
    if (error instanceof ConnectorError) return FAILED;
    throw error;
  }
}
