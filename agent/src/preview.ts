import type { BrainClient, BrainTurnResult } from './brain.js';
import type { Db } from './db.js';
import { getBehavior } from './behavior.js';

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

export async function previewsThisHour(db: Db, teamId: number): Promise<number> {
  const result = await db.query<{ n: number }>(
    "select count(*)::int as n from agent.usage where team_id = $1 and kind = 'preview' and created_at > now() - interval '1 hour'",
    [teamId],
  );
  return result.rows[0]!.n;
}

export async function runPreview(db: Db, brain: BrainClient, teamId: number, input: PreviewInput): Promise<PreviewResult> {
  const behavior = await getBehavior(db, teamId, input.useDraft ? 'draft' : 'live');
  const result = await brain.runTurn({
    team_id: String(teamId),
    customer: { id: 'preview', name: 'Preview customer', email: input.customer.email ?? null, verified: input.customer.verified },
    history: input.messages.map(message => ({ role: message.role === 'magpie' ? 'agent' : 'customer', content: message.content })),
    connections: input.connections,
    behavior: { name: behavior.name, tone: behavior.tone, instructions: behavior.instructions, handoff_rules: behavior.handoffRules },
    preview: true,
  });
  await db.query("insert into agent.usage (team_id, kind, cost_usd) values ($1, 'preview', $2)", [teamId, Number(result.cost_usd ?? 0)]);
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
