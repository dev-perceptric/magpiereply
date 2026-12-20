import type { Db } from './db.js';

export const TURN_OUTCOMES = [
  'replied',
  'drafted',
  'held_back',
  'handed_off',
  'rule_hand_off',
  'monthly_limit',
  'conversation_cap',
  'budget_stop',
  'no_reply',
] as const;
export type TurnOutcome = (typeof TURN_OUTCOMES)[number];

export const TURN_KEEP_DAYS = 180;
const TEXT_LIMIT = 4000;
const TOOL_RESULT_LIMIT = 2000;
const MATCHED_LIMIT = 100;
const PURGE_BATCH = 5000;

export interface Matched {
  id: string | null;
  title: string;
  kind: 'policy' | 'observation' | 'core' | 'escalation' | 'procedure';
  method: 'quick' | 'model' | 'code' | 'prompt';
  selected: boolean;
  rationale: string;
}

export interface ToolResult {
  name: string;
  arguments: unknown;
  result: unknown;
  refused: boolean;
  truncated?: boolean;
}

export interface ModelUsage {
  model: string;
  input_tokens: number;
  cached_input_tokens: number;
  output_tokens: number;
  cost_usd: string;
}

export interface TurnRecord {
  teamId: number;
  runId: number | null;
  conversationId: number;
  inboxId: number | null;
  channel: 'chat' | 'email';
  engine: 'magpie' | 'parlant' | 'rule' | 'none';
  mode: 'draft' | 'auto';
  outcome: TurnOutcome;
  handoff: boolean;
  labels: string[];
  costUsd: number;
  tokensIn: number;
  tokensOut: number;
  seconds: number | null;
  reply: string | null;
  customerMessage: string | null;
  matched: Matched[];
  tools: ToolResult[];
  sources: { id: string; title: string; url: string | null }[];
  check: { passed: boolean; unsupported: string[] } | null;
  usage: ModelUsage[];
}

const cut = (text: string | null): string | null => (text === null ? null : text.slice(0, TEXT_LIMIT));

function cutTool(tool: ToolResult): ToolResult {
  const json = JSON.stringify(tool.result ?? null);
  if (json.length <= TOOL_RESULT_LIMIT) return tool;
  // A cut string, so the stored result stays valid JSON within the limit (quotes and escapes add a little).
  let size = TOOL_RESULT_LIMIT - 2;
  let result = JSON.stringify(json.slice(0, size));
  while (result.length > TOOL_RESULT_LIMIT) {
    size -= result.length - TOOL_RESULT_LIMIT;
    result = JSON.stringify(json.slice(0, Math.max(size, 0)));
  }
  return { ...tool, result: JSON.parse(result), truncated: true };
}

// Saves one turn. It never throws: a turn that can't be recorded must not break the reply, so it logs and returns 0.
export async function recordTurn(db: Db, turn: TurnRecord): Promise<number> {
  try {
    const result = await db.query<{ id: string }>(
      `insert into agent.turns
         (team_id, run_id, conversation_id, inbox_id, channel, engine, mode, outcome, handoff, labels,
          cost_usd, tokens_in, tokens_out, seconds, reply, customer_message, matched, tools, sources, "check", usage)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21)
       returning id`,
      [
        turn.teamId,
        turn.runId,
        turn.conversationId,
        turn.inboxId,
        turn.channel,
        turn.engine,
        turn.mode,
        turn.outcome,
        turn.handoff,
        turn.labels,
        turn.costUsd,
        turn.tokensIn,
        turn.tokensOut,
        turn.seconds,
        cut(turn.reply),
        cut(turn.customerMessage),
        JSON.stringify(turn.matched.slice(0, MATCHED_LIMIT)),
        JSON.stringify(turn.tools.map(cutTool)),
        JSON.stringify(turn.sources),
        turn.check === null ? null : JSON.stringify(turn.check),
        JSON.stringify(turn.usage),
      ],
    );
    return Number(result.rows[0]!.id);
  } catch (error) {
    console.error('[turns] could not record a turn', error);
    return 0;
  }
}

// What a conversation has cost so far, from its runs.
export async function conversationSpend(db: Db, teamId: number, conversationId: number): Promise<number> {
  const result = await db.query<{ total: string }>(
    'select coalesce(sum(cost_usd), 0) as total from agent.runs where team_id = $1 and conversation_id = $2',
    [teamId, conversationId],
  );
  return Number(result.rows[0]!.total);
}

// Deletes turns older than `days`, 5,000 at a time. Returns how many went.
export async function purgeTurns(db: Db, days = TURN_KEEP_DAYS): Promise<number> {
  let total = 0;
  for (;;) {
    const result = await db.query(
      `delete from agent.turns where id in (
         select id from agent.turns where created_at < now() - make_interval(days => $1) order by id limit $2)`,
      [days, PURGE_BATCH],
    );
    total += result.rowCount ?? 0;
    if ((result.rowCount ?? 0) < PURGE_BATCH) return total;
  }
}
