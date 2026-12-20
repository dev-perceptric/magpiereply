import pg, { type PoolClient } from 'pg';
import type { Db } from './db.js';

// Test questions a team keeps with what a good answer says. A question run answers each with the draft Train.
export const MAX_QUESTIONS = 50;
export const MAX_QUESTION = 500;
export const MAX_EXPECTED = 1000;
export const QUESTIONS_FULL = `You can keep ${MAX_QUESTIONS} questions. Delete one to add another.`;

export type TestQuestion = { id: number; question: string; expected: string; createdAt: string };

interface QuestionRow {
  id: string;
  question: string;
  expected: string;
  created_at: Date;
}

const toQuestion = (row: QuestionRow): TestQuestion => ({ id: Number(row.id), question: row.question, expected: row.expected, createdAt: row.created_at.toISOString() });

export async function listQuestions(db: Db, teamId: number): Promise<TestQuestion[]> {
  const result = await db.query<QuestionRow>('select id, question, expected, created_at from agent.test_questions where team_id = $1 order by id', [teamId]);
  return result.rows.map(toQuestion);
}

// Returns 'full' when the team already keeps the most questions it may.
// Given a client, it runs inside that client's open transaction, so the question commits or rolls back with the caller's work.
export async function addQuestion(
  db: Db | PoolClient,
  teamId: number,
  input: { question: string; expected: string },
): Promise<TestQuestion | 'full'> {
  if (!(db instanceof pg.Pool)) return insertQuestion(db, teamId, input);
  const client = await db.connect();
  try {
    await client.query('begin');
    const added = await insertQuestion(client, teamId, input);
    await client.query(added === 'full' ? 'rollback' : 'commit');
    return added;
  } catch (error) {
    await client.query('rollback');
    throw error;
  } finally {
    client.release();
  }
}

async function insertQuestion(client: PoolClient, teamId: number, input: { question: string; expected: string }): Promise<TestQuestion | 'full'> {
  // One add at a time per team, so two saves can't both pass the limit.
  await client.query('select pg_advisory_xact_lock($1)', [teamId]);
  const count = await client.query<{ count: string }>('select count(*) from agent.test_questions where team_id = $1', [teamId]);
  if (Number(count.rows[0]!.count) >= MAX_QUESTIONS) return 'full';
  const inserted = await client.query<QuestionRow>(
    'insert into agent.test_questions (team_id, question, expected) values ($1, $2, $3) returning id, question, expected, created_at',
    [teamId, input.question, input.expected],
  );
  return toQuestion(inserted.rows[0]!);
}

export async function removeQuestion(db: Db, teamId: number, id: number): Promise<boolean> {
  const result = await db.query('delete from agent.test_questions where team_id = $1 and id = $2', [teamId, id]);
  return (result.rowCount ?? 0) > 0;
}

// Starts a run over every question. 'running' when any test (replay or questions) is already going for the team.
export async function startQuestionRun(db: Db, teamId: number): Promise<number | 'empty' | 'running'> {
  const client = await db.connect();
  try {
    await client.query('begin');
    await client.query('select pg_advisory_xact_lock($1)', [teamId]);
    const count = await client.query<{ count: string }>('select count(*) from agent.test_questions where team_id = $1', [teamId]);
    if (Number(count.rows[0]!.count) === 0) {
      await client.query('rollback');
      return 'empty';
    }
    const running = await client.query("select 1 from agent.eval_runs where team_id = $1 and status = 'running' limit 1", [teamId]);
    if (running.rows.length > 0) {
      await client.query('rollback');
      return 'running';
    }
    const inserted = await client.query<{ id: string }>("insert into agent.eval_runs (team_id, kind) values ($1, 'questions') returning id", [teamId]);
    await client.query('commit');
    return Number(inserted.rows[0]!.id);
  } catch (error) {
    await client.query('rollback');
    throw error;
  } finally {
    client.release();
  }
}
