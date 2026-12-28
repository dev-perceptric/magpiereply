import type { Db } from '../db.js';
import type { Removable } from './cartesia.js';
import { withDefaults, type VoiceDraft } from './settings.js';

// Voice agents, their phone numbers and their calls, in the database.

export interface VoiceAgent {
  id: number;
  teamId: number;
  draft: VoiceDraft;
  live: VoiceDraft | null;
  updatedAt: Date;
  publishedAt: Date | null;
  cartesiaAgentId: string | null;
  cartesiaTestId: string | null;
}

interface AgentRow {
  id: string;
  team_id: string;
  draft: VoiceDraft;
  live: VoiceDraft | null;
  updated_at: Date;
  published_at: Date | null;
  cartesia_agent_id: string | null;
  cartesia_test_id: string | null;
}

const toAgent = (row: AgentRow): VoiceAgent => ({
  id: Number(row.id),
  teamId: Number(row.team_id),
  draft: withDefaults(row.draft),
  live: row.live && withDefaults(row.live),
  updatedAt: row.updated_at,
  publishedAt: row.published_at,
  cartesiaAgentId: row.cartesia_agent_id,
  cartesiaTestId: row.cartesia_test_id,
});

export async function listAgents(db: Db, teamId: number): Promise<VoiceAgent[]> {
  const result = await db.query<AgentRow>('select * from agent.voice_agents where team_id = $1 order by id', [teamId]);
  return result.rows.map(toAgent);
}

export async function findAgent(db: Db, teamId: number, agentId: number): Promise<VoiceAgent | null> {
  const result = await db.query<AgentRow>('select * from agent.voice_agents where team_id = $1 and id = $2', [teamId, agentId]);
  return result.rows[0] ? toAgent(result.rows[0]) : null;
}

// The agent behind a call, and whether the call reached its test copy.
export async function findByCartesiaId(db: Db, cartesiaId: string): Promise<{ agent: VoiceAgent; test: boolean } | null> {
  const result = await db.query<AgentRow>('select * from agent.voice_agents where cartesia_agent_id = $1 or cartesia_test_id = $1', [cartesiaId]);
  const row = result.rows[0];
  return row ? { agent: toAgent(row), test: row.cartesia_test_id === cartesiaId } : null;
}

export async function createAgent(db: Db, teamId: number, draft: VoiceDraft): Promise<VoiceAgent> {
  const result = await db.query<AgentRow>('insert into agent.voice_agents (team_id, draft) values ($1, $2) returning *', [teamId, JSON.stringify(draft)]);
  return toAgent(result.rows[0]!);
}

// True for a team t whose calls are limited now (agent.teams.calls_limited_from).
export const LIMITED = '(t.calls_limited_from <= now() and (t.calls_limited_until is null or t.calls_limited_until > now())) is true';

export async function callsLimited(db: Db, teamId: number): Promise<boolean> {
  const result = await db.query<{ limited: boolean }>(`select ${LIMITED} as limited from agent.teams t where t.id = $1`, [teamId]);
  return result.rows[0]?.limited ?? false;
}

// Returns null when someone else saved after this draft was loaded. Times are compared to the millisecond, which is
// as much of one as the dashboard gets.
export async function saveDraft(db: Db, agent: VoiceAgent, draft: VoiceDraft, loadedAt: string): Promise<VoiceAgent | null> {
  const result = await db.query<AgentRow>(
    `update agent.voice_agents set draft = $2, updated_at = now()
     where id = $1 and date_trunc('milliseconds', updated_at) = date_trunc('milliseconds', $3::timestamptz) returning *`,
    [agent.id, JSON.stringify(draft), loadedAt],
  );
  return result.rows[0] ? toAgent(result.rows[0]) : null;
}

export interface VoiceNumber {
  id: number;
  number: string;
  label: string;
  kind: 'cartesia' | 'twilio';
  agentId: number | null;
  cartesiaId: string;
}

interface NumberRow {
  id: string;
  number: string;
  label: string;
  kind: 'cartesia' | 'twilio';
  voice_agent_id: string | null;
  cartesia_id: string;
}

const toNumber = (row: NumberRow): VoiceNumber => ({
  id: Number(row.id),
  number: row.number,
  label: row.label,
  kind: row.kind,
  agentId: row.voice_agent_id === null ? null : Number(row.voice_agent_id),
  cartesiaId: row.cartesia_id,
});

export async function listNumbers(db: Db, teamId: number): Promise<VoiceNumber[]> {
  const result = await db.query<NumberRow>('select * from agent.voice_numbers where team_id = $1 order by id', [teamId]);
  return result.rows.map(toNumber);
}

export async function addNumber(db: Db, teamId: number, number: Omit<VoiceNumber, 'id' | 'agentId'>): Promise<VoiceNumber> {
  const result = await db.query<NumberRow>(
    'insert into agent.voice_numbers (team_id, number, label, kind, cartesia_id) values ($1, $2, $3, $4, $5) returning *',
    [teamId, number.number, number.label, number.kind, number.cartesiaId],
  );
  return toNumber(result.rows[0]!);
}

export async function setNumberAgent(db: Db, numberId: number, agentId: number | null): Promise<void> {
  await db.query('update agent.voice_numbers set voice_agent_id = $2 where id = $1', [numberId, agentId]);
}

export type Outcome = 'answered' | 'message' | 'transferred' | 'dropped' | 'silent';
export interface TranscriptTurn {
  who: 'agent' | 'caller';
  text: string;
  // Seconds from the start of the call.
  at: number;
}
export interface CallMessage {
  name: string;
  phone: string;
  text: string;
  question: string;
}

export interface VoiceCall {
  id: number;
  teamId: number;
  agentId: number | null;
  agentName: string | null;
  cartesiaCallId: string;
  test: boolean;
  from: string | null;
  startedAt: Date;
  seconds: number | null;
  outcome: Outcome | null;
  summary: string | null;
  transcript: TranscriptTurn[];
  message: CallMessage | null;
  recorded: boolean;
  conversationId: number | null;
  verifiedEmail: string | null;
}

interface CallRow {
  id: string;
  team_id: string;
  voice_agent_id: string | null;
  agent_name: string | null;
  cartesia_call_id: string;
  test: boolean;
  from_number: string | null;
  started_at: Date;
  seconds: number | null;
  outcome: Outcome | null;
  summary: string | null;
  transcript: TranscriptTurn[];
  message: CallMessage | null;
  recorded: boolean;
  conversation_id: string | null;
  verified_email: string | null;
}

const CALLS = `select c.*, a.draft->>'name' as agent_name from agent.voice_calls c left join agent.voice_agents a on a.id = c.voice_agent_id`;

const toCall = (row: CallRow): VoiceCall => ({
  id: Number(row.id),
  teamId: Number(row.team_id),
  agentId: row.voice_agent_id === null ? null : Number(row.voice_agent_id),
  agentName: row.agent_name,
  cartesiaCallId: row.cartesia_call_id,
  test: row.test,
  from: row.from_number,
  startedAt: row.started_at,
  seconds: row.seconds,
  outcome: row.outcome,
  summary: row.summary,
  transcript: row.transcript,
  message: row.message,
  recorded: row.recorded,
  conversationId: row.conversation_id === null ? null : Number(row.conversation_id),
  verifiedEmail: row.verified_email,
});

const CALLS_PER_PAGE = 30;

// Finished calls, newest first, without the test ones.
export async function listCalls(db: Db, teamId: number, filter: { agentId?: number; before?: number }): Promise<VoiceCall[]> {
  const result = await db.query<CallRow>(
    `${CALLS} where c.team_id = $1 and not c.test and c.seconds is not null and ($2::bigint is null or c.voice_agent_id = $2)
     and ($3::bigint is null or c.id < $3) order by c.id desc limit $4`,
    [teamId, filter.agentId ?? null, filter.before ?? null, CALLS_PER_PAGE],
  );
  return result.rows.map(toCall);
}

export async function findCall(db: Db, callId: number): Promise<VoiceCall | null> {
  const result = await db.query<CallRow>(`${CALLS} where c.id = $1`, [callId]);
  return result.rows[0] ? toCall(result.rows[0]) : null;
}

export interface Usage {
  calls: number;
  seconds: number;
  testSeconds: number;
}

// This calendar month, by agent id. A test call that hasn't ended yet counts in full, so nobody starts ten at once.
export async function monthUsage(db: Db, teamId: number, testLimitSeconds: number): Promise<Map<number, Usage>> {
  const result = await db.query<{ voice_agent_id: string; calls: number; seconds: number; test_seconds: number }>(
    `select voice_agent_id, count(*) filter (where not test and seconds is not null)::int as calls,
       coalesce(sum(seconds) filter (where not test), 0)::int as seconds,
       coalesce(sum(coalesce(seconds, $2::int)) filter (where test), 0)::int as test_seconds
     from agent.voice_calls where team_id = $1 and voice_agent_id is not null and created_at >= date_trunc('month', now())
     group by voice_agent_id`,
    [teamId, testLimitSeconds],
  );
  return new Map(result.rows.map(row => [Number(row.voice_agent_id), { calls: row.calls, seconds: row.seconds, testSeconds: row.test_seconds }]));
}

export async function removeLater(db: Db, kind: Removable, cartesiaId: string): Promise<void> {
  await db.query('insert into agent.voice_removals (kind, cartesia_id) values ($1, $2) on conflict do nothing', [kind, cartesiaId]);
}

const CALL_DAYS = 180;
// Call records are kept as long as chat turn records.
export async function purgeCalls(db: Db): Promise<number> {
  const result = await db.query('delete from agent.voice_calls where created_at < now() - make_interval(days => $1::int)', [CALL_DAYS]);
  return result.rowCount ?? 0;
}
