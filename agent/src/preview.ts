import type { BrainClient, BrainTurnResult } from './brain.js';
import type { BrainTrain } from './train/for-brain.js';
import type { Db } from './db.js';
import type { AppClient, AppConversation } from './chatwoot.js';
import { AppApiError } from './chatwoot.js';
import { getSection } from './train/sections.js';
import { prepareTurn } from './train/pipeline.js';
import type { MatchedRule } from './train/escalation.js';
import type { PreparedTurn, Team } from './train/pipeline.js';
import type { TurnLookups } from './lookups/index.js';
import type { AppContact } from './train/customer-data.js';
import type { Matched } from './turns.js';

// A try-out from the AI Agent tab: the brain answers as it would for a customer, but nothing is written to a
// conversation, Stripe or Linear. It never touches agent.events, agent.runs or the app.

export const PREVIEWS_PER_HOUR = 60;
export const PREVIEW_LIMIT_MESSAGE = 'You can try 60 messages an hour. Try again in a few minutes.';

// The app's channel behind each choice in the try-out, so rules on the channel match as they would live.
const PREVIEW_CHANNELS = { chat: 'Channel::WebWidget', email: 'Channel::Email' } as const;

export type PreviewInput = {
  messages: Array<{ role: 'customer' | 'magpie'; content: string }>;
  customer: { email?: string; verified: boolean };
  useDraft: boolean;
  connections: Array<{ provider: string; url: string; token: string }>;
  // The lookups open to a signed-in customer.
  lookups?: TurnLookups;
  accountId: number;
  contactId: number | null;
  channel: 'chat' | 'email';
};

export type PreviewResult = {
  reply: string;
  steps: Array<{ label: string }>;
  sources: Array<{ title: string }>;
  handoff: boolean;
  attributes: Record<string, string>; // keyed by the attribute's name, as the panel shows it
  rule: { name: string; because: string } | null;
  procedure: string | null;
  guidance: Array<{ title: string }>; // the guidelines the reply followed
  labels: string[]; // the labels the reply would add
  cost_usd: string; // what this try-out cost, 5 decimals
  matched: Matched[]; // the rules the brain checked and whether each was used
};

// Each try-out first takes one of the hour's 60 places, under a per-team lock so parallel requests can't all
// pass the count. The place is kept even when the brain fails, so failures can't be retried without limit.
// Returns the usage row's id, or null when the hour is used up.
const PREVIEW_LOCK = 7_001;

export async function reservePreview(db: Db, teamId: number): Promise<number | null> {
  const client = await db.connect();
  try {
    await client.query('begin');
    await client.query('select pg_advisory_xact_lock($1, $2)', [PREVIEW_LOCK, teamId]);
    const used = await client.query<{ n: number }>(
      "select count(*)::int as n from agent.usage where team_id = $1 and kind = 'preview' and created_at > now() - interval '1 hour'",
      [teamId],
    );
    if (used.rows[0]!.n >= PREVIEWS_PER_HOUR) {
      await client.query('rollback');
      return null;
    }
    const row = await client.query<{ id: string }>("insert into agent.usage (team_id, kind) values ($1, 'preview') returning id", [teamId]);
    await client.query('commit');
    return Number(row.rows[0]!.id);
  } catch (error) {
    await client.query('rollback');
    throw error;
  } finally {
    client.release();
  }
}

// Reading the team's settings or teams failed; the try-out's place in the hour is kept.
export class PreviewUnavailable extends Error {}

export async function runPreview(
  db: Db,
  brain: BrainClient,
  app: Pick<AppClient, 'listTeams' | 'getContact' | 'getCompany'>,
  teamId: number,
  usageId: number,
  input: PreviewInput,
): Promise<PreviewResult> {
  const state = input.useDraft ? 'draft' : 'live';
  const contact = input.contactId === null ? null : await contactFor(app, input.accountId, input.contactId);
  const conversation: AppConversation = {
    id: 0,
    meta: { channel: PREVIEW_CHANNELS[input.channel], sender: contact ? { id: contact.id, name: contact.name, email: contact.email } : null },
  };
  const history = input.messages.map(message => ({ role: message.role === 'magpie' ? ('agent' as const) : ('customer' as const), content: message.content }));
  let prepared: PreparedTurn;
  try {
    prepared = await prepareTurn(
      { db, brain, app },
      { teamId, accountId: input.accountId, state, inboxId: null, history, contact, conversation },
    );
  } catch (error) {
    throw new PreviewUnavailable((error as Error).message);
  }
  const detectionCost = prepared.detection?.costUsd ?? 0;
  const names = await attributeNames(db, teamId, state);
  const attributes = Object.fromEntries(Object.entries(prepared.attributes).map(([key, value]) => [names[key] ?? key, value]));

  if (prepared.rule) {
    await saveCost(db, usageId, detectionCost);
    return ruleResult(prepared.rule, prepared.teams, attributes, detectionCost);
  }

  const result = await brain.runTurn({
    team_id: String(teamId),
    customer: {
      id: 'preview',
      name: 'Preview customer',
      email: input.customer.email ?? null,
      verified: input.customer.verified,
      facts: prepared.facts,
    },
    history,
    connections: input.connections,
    lookups: input.lookups,
    train: prepared.train,
    preview: true,
    channel: input.channel,
  });
  await saveCost(db, usageId, detectionCost + Number(result.cost_usd ?? 0));
  const steps = result.tools.map(tool => ({ label: lookupLabel(tool.name, input.lookups) ?? stepLabel(tool) }));
  if (result.procedure) steps.unshift({ label: `Followed procedure: ${result.procedure.title}` });
  if (Object.keys(attributes).length > 0) {
    steps.unshift({ label: `Tagged: ${Object.entries(attributes).map(([name, value]) => `${name} ${value}`).join(', ')}` });
  }
  return {
    reply: result.reply ?? '',
    steps,
    sources: (result.sources ?? []).map(source => ({ title: source.title })),
    handoff: Boolean(result.handoff),
    attributes,
    rule: null,
    procedure: result.procedure?.title ?? null,
    guidance: guidanceTitles(prepared.train.guidance, result.guidance ?? []),
    labels: result.labels ?? [],
    cost_usd: (detectionCost + Number(result.cost_usd ?? 0)).toFixed(5),
    matched: result.matched ?? [],
  };
}

async function saveCost(db: Db, usageId: number, costUsd: number): Promise<void> {
  await db.query('update agent.usage set cost_usd = $2 where id = $1', [usageId, costUsd]);
}

async function contactFor(app: Pick<AppClient, 'getContact'>, accountId: number, contactId: number): Promise<AppContact | null> {
  try {
    return await app.getContact(accountId, contactId);
  } catch (error) {
    if (error instanceof AppApiError && error.status === 404) return null;
    throw error;
  }
}

async function attributeNames(db: Db, teamId: number, state: 'draft' | 'live'): Promise<Record<string, string>> {
  const section = await getSection(db, teamId, state, 'attributes');
  return Object.fromEntries(section.value.items.map(item => [item.key, item.name]));
}

// A matching rule answers for Magpie: nothing goes to the brain, and the panel says what would have happened.
function ruleResult(rule: MatchedRule, teams: Team[], attributes: Record<string, string>, detectionCost: number): PreviewResult {
  const { action } = rule;
  let label = `Would stay out of the chat (rule: ${rule.name})`;
  if (action.kind === 'hand_off') {
    const team = action.team_id === null ? undefined : teams.find(candidate => candidate.id === action.team_id);
    label = team ? `Would hand this to ${team.name} (rule: ${rule.name})` : `Would hand this over (rule: ${rule.name})`;
  }
  return {
    reply: '',
    steps: [{ label }],
    sources: [],
    handoff: true,
    attributes,
    rule: { name: rule.name, because: rule.because },
    procedure: null,
    guidance: [],
    labels: [],
    cost_usd: detectionCost.toFixed(5),
    matched: [],
  };
}

function money(amount: unknown): string {
  const [value, currency] = String(amount).split(' ');
  return currency === 'USD' ? `$${value}` : String(amount);
}

function lookupLabel(name: string, lookups: TurnLookups | undefined): string | null {
  const title = lookups?.tools.find(tool => tool.name === name)?.title;
  return title ? `Looked up ${title}` : null;
}

function stepLabel(tool: BrainTurnResult['tools'][number]): string {
  if (tool.preview && tool.name === 'propose_refund') return `Would refund ${money(tool.would?.amount)} (preview)`;
  if (tool.preview && tool.name === 'send_verification_code') return 'Would email a sign-in code (preview)';
  if (tool.name === 'list_recent_charges') return 'Looked up recent charges';
  if (tool.name === 'stripe_billing') return 'Looked up subscriptions and invoices';
  if (tool.name === 'transfer_to_human') return `Would hand off to ${String(tool.arguments.team ?? 'a person')}`;
  return `Used ${tool.name.replaceAll('_', ' ')}`;
}

// The titles of the guidelines the brain says it followed; ids that are not in what it was sent are dropped.
function guidanceTitles(sent: BrainTrain['guidance'], followed: string[]): Array<{ title: string }> {
  return followed.flatMap(id => sent.filter(line => line.id === id).map(line => ({ title: line.title })));
}
