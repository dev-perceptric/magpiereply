import type { Db } from './db.js';
import type { BrainTurnContext } from './brain.js';

export const TURN_OUTCOMES = [
  'replied',
  'drafted',
  'held_back',
  'handed_off',
  'rule_hand_off',
  'monthly_limit',
  'plan_limit',
  'conversation_cap',
  'budget_stop',
  'no_reply',
  // Every try of the turn failed: no reply went out and people need to look. The row's reply holds the error.
  'failed',
] as const;
export type TurnOutcome = (typeof TURN_OUTCOMES)[number];

export const TURN_KEEP_DAYS = 180;
const TEXT_LIMIT = 4000;
const TOOL_RESULT_LIMIT = 2000;
const MATCHED_LIMIT = 100;
const MATCHED_TEXT_LIMIT = 500;
const PURGE_BATCH = 5000;

export interface Matched {
  id: string | null;
  title: string;
  kind: 'policy' | 'observation' | 'core' | 'escalation' | 'procedure';
  method: 'quick' | 'model' | 'code' | 'prompt';
  selected: boolean;
  // Null on the Magpie engine, which judges rules in its prompt and gives no reason.
  rationale: string | null;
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

// Postgres rejects NUL in text and jsonb, and lone surrogates in jsonb. Strip them from every string, keys included.
// eslint-disable-next-line no-control-regex
const BAD_CHARS = /\u0000|[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/g;
const clean = (text: string): string => text.replace(BAD_CHARS, '');

function cleanDeep<T>(value: T): T {
  if (typeof value === 'string') return clean(value) as T;
  if (Array.isArray(value)) return value.map(cleanDeep) as T;
  if (value !== null && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [clean(key), cleanDeep(item)])) as T;
  }
  return value;
}

// Cuts at a number of characters (code points), never in the middle of a pair.
const head = (text: string, size: number): string => Array.from(text).slice(0, Math.max(size, 0)).join('');
const cut = (text: string | null): string | null => (text === null ? null : head(clean(text), TEXT_LIMIT));

// A matched rule's title and rationale come from team-written rules and the model; each is cut so one entry stays small.
function cutMatched(entry: Matched): Matched {
  const cleaned = cleanDeep(entry);
  return {
    ...cleaned,
    title: head(cleaned.title, MATCHED_TEXT_LIMIT),
    rationale: cleaned.rationale === null ? null : head(cleaned.rationale, MATCHED_TEXT_LIMIT),
  };
}

// A value over the limit as JSON becomes a cut string of that JSON, so it stays valid JSON within the limit.
function cutJson(value: unknown): { value: unknown; truncated: boolean } {
  const json = JSON.stringify(value ?? null);
  if (json.length <= TOOL_RESULT_LIMIT) return { value, truncated: false };
  let size = TOOL_RESULT_LIMIT - 2;
  let text = JSON.stringify(head(json, size));
  while (text.length > TOOL_RESULT_LIMIT) {
    size -= text.length - TOOL_RESULT_LIMIT;
    text = JSON.stringify(head(json, size));
  }
  return { value: JSON.parse(text), truncated: true };
}

function cutTool(tool: ToolResult): ToolResult {
  const cleaned = cleanDeep(tool);
  const result = cutJson(cleaned.result);
  const args = cutJson(cleaned.arguments);
  const out: ToolResult = { ...cleaned, arguments: args.value, result: result.value };
  if (result.truncated || args.truncated) out.truncated = true;
  return out;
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
        cleanDeep(turn.labels),
        turn.costUsd,
        turn.tokensIn,
        turn.tokensOut,
        turn.seconds,
        cut(turn.reply),
        cut(turn.customerMessage),
        JSON.stringify(turn.matched.slice(0, MATCHED_LIMIT).map(cutMatched)),
        JSON.stringify(turn.tools.map(cutTool)),
        JSON.stringify(cleanDeep(turn.sources)),
        turn.check === null ? null : JSON.stringify(cleanDeep(turn.check)),
        JSON.stringify(cleanDeep(turn.usage)),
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

// Deletes turns older than `days`, `batch` at a time. Returns how many went. Cross-team on purpose: retention applies to everyone.
export async function purgeTurns(db: Db, days = TURN_KEEP_DAYS, batch = PURGE_BATCH): Promise<number> {
  // A batch of 0 would delete nothing and loop forever.
  if (!Number.isInteger(batch) || batch <= 0) throw new RangeError(`purge batch must be a positive whole number, got ${batch}`);
  // One small row per hand-off, so there's no need for batches.
  await db.query('delete from agent.pictures_read where created_at < now() - make_interval(days => $1)', [days]);
  await db.query('delete from agent.handoffs where created_at < now() - make_interval(days => $1)', [days]);
  let total = 0;
  for (;;) {
    const result = await db.query(
      `delete from agent.turns where id in (
         select id from agent.turns where created_at < now() - make_interval(days => $1) order by id limit $2)`,
      [days, batch],
    );
    total += result.rowCount ?? 0;
    if ((result.rowCount ?? 0) < batch) return total;
  }
}

// One of the team's turns, as Fix this hands it to the brain. Null when the turn isn't the team's.
export async function turnForAsk(db: Db, teamId: number, turnId: number): Promise<BrainTurnContext | null> {
  const result = await db.query<{
    id: string;
    conversation_id: string;
    customer_message: string | null;
    reply: string | null;
    outcome: string;
    engine: string;
    matched: Matched[];
    tools: ToolResult[];
    sources: Array<{ title: string }>;
    check: { unsupported?: string[] } | null;
  }>(
    `select id, conversation_id, customer_message, reply, outcome, engine, matched, tools, sources, "check"
       from agent.turns where team_id = $1 and id = $2`,
    [teamId, turnId],
  );
  const row = result.rows[0];
  if (!row) return null;
  return {
    id: Number(row.id),
    conversation_id: Number(row.conversation_id),
    customer_message: row.customer_message ?? '',
    reply: row.reply ?? '',
    outcome: row.outcome,
    engine: row.engine,
    matched: row.matched.map(entry => ({ title: entry.title, selected: entry.selected })),
    tools: row.tools.map(tool => tool.name),
    sources: row.sources.map(source => source.title),
    unsupported: row.check?.unsupported ?? [],
  };
}
