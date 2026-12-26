import { latestRun, listAnswers, type AnswerRun } from '../answers/store.js';
import type { Db } from '../db.js';
import { aiTrainFor } from '../drafting/store.js';
import type { PastConversation } from '../drafting/types.js';

// One-button setup: what a team started, how far it is, and what the agent looks like now.

export interface Setup {
  id: number;
  teamId: number;
  status: 'working' | 'ready' | 'failed';
  stage: 'reading' | 'learning';
  error: string | null;
  buildUsageId: number | null;
  answersUsageId: number | null;
  setId: number | null;
  conversations: PastConversation[];
  by: string | null;
  createdAt: Date;
}

interface SetupRow {
  id: string;
  team_id: string;
  status: Setup['status'];
  stage: Setup['stage'];
  error: string | null;
  build_usage_id: string | null;
  answers_usage_id: string | null;
  set_id: string | null;
  input: { conversations?: PastConversation[] } | null;
  created_by: string | null;
  created_at: Date;
}

const COLUMNS = 'id, team_id, status, stage, error, build_usage_id, answers_usage_id, set_id, input, created_by, created_at';
const idOrNull = (value: string | null): number | null => (value === null ? null : Number(value));
const toSetup = (row: SetupRow): Setup => ({
  id: Number(row.id),
  teamId: Number(row.team_id),
  status: row.status,
  stage: row.stage,
  error: row.error,
  buildUsageId: idOrNull(row.build_usage_id),
  answersUsageId: idOrNull(row.answers_usage_id),
  setId: idOrNull(row.set_id),
  conversations: row.input?.conversations ?? [],
  by: row.created_by,
  createdAt: row.created_at,
});

export async function findSetup(db: Db, id: number): Promise<Setup | null> {
  const result = await db.query<SetupRow>(`select ${COLUMNS} from agent.setups where id = $1`, [id]);
  return result.rows[0] ? toSetup(result.rows[0]) : null;
}

export async function latestSetup(db: Db, teamId: number): Promise<Setup | null> {
  const result = await db.query<SetupRow>(`select ${COLUMNS} from agent.setups where team_id = $1 order by id desc limit 1`, [teamId]);
  return result.rows[0] ? toSetup(result.rows[0]) : null;
}

// Returns null when one is already working.
export async function createSetup(
  db: Db,
  teamId: number,
  start: { buildUsageId: number; answersUsageId: number | null; conversations: PastConversation[]; by: string | null },
): Promise<number | null> {
  const result = await db.query<{ id: string }>(
    `insert into agent.setups (team_id, build_usage_id, answers_usage_id, input, created_by) values ($1, $2, $3, $4, $5)
     on conflict (team_id) where status = 'working' do nothing returning id`,
    [teamId, start.buildUsageId, start.answersUsageId, JSON.stringify({ conversations: start.conversations }), start.by],
  );
  return result.rows[0] ? Number(result.rows[0].id) : null;
}

// Shows it's still going, so it isn't taken for one whose job was lost.
export async function touchSetup(db: Db, id: number): Promise<void> {
  await db.query('update agent.setups set updated_at = now() where id = $1', [id]);
}

export async function startLearning(db: Db, id: number, made: { setId: number; runId: number | null }): Promise<void> {
  await db.query("update agent.setups set stage = 'learning', set_id = $2, answer_run_id = $3, updated_at = now() where id = $1", [id, made.setId, made.runId]);
}

export async function finishSetup(db: Db, id: number, error: string | null = null): Promise<void> {
  await db.query(
    "update agent.setups set status = $2, error = $3, input = null, updated_at = now(), finished_at = now() where id = $1 and status = 'working'",
    [id, error === null ? 'ready' : 'failed', error],
  );
}

const SETTLED = ['found', 'answered'];

// The agent as the draft has it now, in a few lines a person can check at a glance.
export async function agentSummary(db: Db, teamId: number) {
  const [train, answers] = await Promise.all([aiTrainFor(db, teamId), listAnswers(db, teamId)]);
  const on = <T extends { enabled: boolean }>(items: T[]) => items.filter(item => item.enabled);
  const asked = answers.filter(answer => answer.kind !== 'live');
  return {
    name: train.basics.name,
    tone: train.basics.tone,
    company: train.agent.company_summary,
    policies: on(train.guidance).map(item => item.title),
    procedures: on(train.procedures).map(item => item.title),
    saved_replies: on(train.saved_replies).length,
    glossary: on(train.glossary).length,
    escalation: on(train.escalation).length,
    tests: train.tests.length,
    answers: { answered: asked.filter(answer => SETTLED.includes(answer.kind)).length, total: asked.length },
  };
}

export const answersStatus = async (db: Db, teamId: number): Promise<AnswerRun['status'] | null> => (await latestRun(db, teamId))?.status ?? null;
