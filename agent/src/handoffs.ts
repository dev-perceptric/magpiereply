import type { Db } from './db.js';

// Why Magpie passed a conversation to people. One row per hand-off, so reports can say what to fix.
export const HANDOFF_REASONS = [
  'asked_for_person',
  'missing_knowledge',
  'not_set_up',
  'team_rule',
  'upset_or_legal',
  'tool_failed',
  'unreadable_file',
  'went_quiet',
  'reply_limit',
  'spending_limit',
  'plan_limit',
  'held_back',
  'other',
] as const;
export type HandoffReason = (typeof HANDOFF_REASONS)[number];

export async function recordHandoff(
  db: Db,
  handoff: { teamId: number; conversationId: number; inboxId: number | null; reason: HandoffReason },
): Promise<void> {
  await db.query('insert into agent.handoffs (team_id, conversation_id, inbox_id, reason) values ($1, $2, $3, $4)', [
    handoff.teamId,
    handoff.conversationId,
    handoff.inboxId,
    handoff.reason,
  ]);
}

// The reason Magpie gave with its own hand-off. An older brain sends none; then an answer with nothing behind it counts
// as missing knowledge.
export function reasonOf(result: { handoff: { kind?: string | null } | null; sources?: unknown[] }): HandoffReason {
  const kind = result.handoff?.kind;
  if (kind && (HANDOFF_REASONS as readonly string[]).includes(kind)) return kind as HandoffReason;
  return (result.sources ?? []).length === 0 ? 'missing_knowledge' : 'other';
}
