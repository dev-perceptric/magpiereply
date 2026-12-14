import type { BrainClient, BrainTurnResult } from './brain.js';
import type { Db } from './db.js';
import { behaviorForBrain } from './behavior.js';

// A try-out from the AI Agent tab: the brain answers as it would for a customer, but nothing is written to a
// conversation, Stripe or Linear. It never touches agent.events, agent.runs or the app.

export const PREVIEWS_PER_HOUR = 60;
export const PREVIEW_LIMIT_MESSAGE = 'You can try 60 messages an hour. Try again in a few minutes.';

export type PreviewInput = {
  messages: Array<{ role: 'customer' | 'magpie'; content: string }>;
  customer: { email?: string; verified: boolean };
  useDraft: boolean;
  connections: Array<{ provider: string; url: string; token: string }>;
};

export type PreviewResult = { reply: string; steps: Array<{ label: string }>; sources: Array<{ title: string }>; handoff: boolean };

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

export async function runPreview(
  db: Db,
  brain: BrainClient,
  teamId: number,
  usageId: number,
  input: PreviewInput,
): Promise<PreviewResult> {
  const behavior = await behaviorForBrain(db, teamId, input.useDraft ? 'draft' : 'live');
  const result = await brain.runTurn({
    team_id: String(teamId),
    customer: { id: 'preview', name: 'Preview customer', email: input.customer.email ?? null, verified: input.customer.verified },
    history: input.messages.map(message => ({ role: message.role === 'magpie' ? 'agent' : 'customer', content: message.content })),
    connections: input.connections,
    behavior,
    preview: true,
  });
  await db.query('update agent.usage set cost_usd = $2 where id = $1', [usageId, Number(result.cost_usd ?? 0)]);
  return {
    reply: result.reply ?? '',
    steps: result.tools.map(tool => ({ label: stepLabel(tool) })),
    sources: (result.sources ?? []).map(source => ({ title: source.title })),
    handoff: Boolean(result.handoff),
  };
}

function money(amount: unknown): string {
  const [value, currency] = String(amount).split(' ');
  return currency === 'USD' ? `$${value}` : String(amount);
}

function stepLabel(tool: BrainTurnResult['tools'][number]): string {
  if (tool.preview && tool.name === 'propose_refund') return `Would refund ${money(tool.would?.amount)} (preview)`;
  if (tool.preview && tool.name === 'send_verification_code') return 'Would email a sign-in code (preview)';
  if (tool.name === 'list_recent_charges') return 'Looked up recent charges';
  if (tool.name === 'transfer_to_human') return `Would hand off to ${String(tool.arguments.team ?? 'a person')}`;
  return `Used ${tool.name.replaceAll('_', ' ')}`;
}
