import type { PoolClient } from 'pg';
import type { BrainAnswer, BrainArticle } from '../brain.js';
import { insertSnippet, MAX_SNIPPET_TITLE, rewriteSnippet } from '../content.js';
import { inTransaction, type Db } from '../db.js';

// What customers ask a business most, and what its content says to each question. The team is asked about a few at a
// time. The rest wait in the list, and until there's an answer the agents take a message.

// More than this at once and setting up feels like filling in a form.
export const MAX_ASKS = 5;
export const MAX_ANSWER = 1000;
// The brain checks this many again in one go.
const MAX_RECHECK = 30;

export type AnswerKind = 'found' | 'conflict' | 'missing' | 'live' | 'answered' | 'skipped';
export interface AnswerOption {
  answer: string;
  title: string;
  url: string | null;
  // Set when a teammate wrote it to a customer.
  conversation_id: number | null;
}
interface AnswerSource {
  title: string;
  url: string | null;
  // The page's own words, to tell later whether it still says so.
  passage: string;
}
export interface Answer {
  id: number;
  question: string;
  topic: string;
  kind: AnswerKind;
  answer: string;
  sources: AnswerSource[];
  options: AnswerOption[];
  asked: number;
  money: boolean;
  ask: boolean;
  // A teammate marked it wrong.
  wrong: boolean;
  // The newest chats that asked it.
  chats: number[];
}

interface AnswerRow extends Omit<Answer, 'id'> {
  id: string;
}

const CHATS_SHOWN = 3;
// A search leaves these in place: what a person settled, and questions that came from real chats.
const KEPT = "(kind in ('answered', 'skipped') or wrong or exists (select 1 from agent.gaps g where g.answer_id = answers.id))";
// The brain takes this many.
const MAX_SETTLED = 200;

// A person's answer is read from its snippet, so an edit in Content shows here too.
const ANSWERS = `select a.id, a.question, a.topic, a.kind, coalesce(d.body, a.answer) as answer, a.sources, a.options, a.asked, a.money, a.ask, a.wrong,
    array(select g.conversation_id::int from agent.gaps g where g.answer_id = a.id order by g.id desc limit ${CHATS_SHOWN}) as chats
  from agent.answers a left join agent.knowledge_documents d on d.source_id = a.snippet_id`;

const toAnswer = (row: AnswerRow): Answer => ({ ...row, id: Number(row.id) });

// What matters most first: what could cost money, then what's asked most.
export async function listAnswers(db: Db, teamId: number): Promise<Answer[]> {
  const result = await db.query<AnswerRow>(`${ANSWERS} where a.team_id = $1 order by a.money desc, a.asked desc, a.id`, [teamId]);
  return result.rows.map(toAnswer);
}

export interface AnswerRun {
  id: number;
  status: 'working' | 'ready' | 'failed';
  error: string | null;
  createdAt: Date;
}

export async function latestRun(db: Db, teamId: number): Promise<AnswerRun | null> {
  const result = await db.query<{ id: string; status: AnswerRun['status']; error: string | null; created_at: Date }>(
    'select id, status, error, created_at from agent.answer_runs where team_id = $1 order by id desc limit 1',
    [teamId],
  );
  const row = result.rows[0];
  return row ? { id: Number(row.id), status: row.status, error: row.error, createdAt: row.created_at } : null;
}

// Returns null when a run is already working.
export async function startRun(db: Db, teamId: number, run: { usageId: number; input: unknown }): Promise<number | null> {
  const result = await db.query<{ id: string }>(
    `insert into agent.answer_runs (team_id, usage_id, input) values ($1, $2, $3)
     on conflict (team_id) where status = 'working' do nothing returning id`,
    [teamId, run.usageId, JSON.stringify(run.input)],
  );
  return result.rows[0] ? Number(result.rows[0].id) : null;
}

export async function failRun(db: Db, runId: number, error: string): Promise<void> {
  await db.query("update agent.answer_runs set status = 'failed', error = $2, input = null, finished_at = now() where id = $1 and status = 'working'", [runId, error]);
}

// Marks the few most important open questions to ask about, up to MAX_ASKS at once.
export async function pickAsks(client: PoolClient, teamId: number): Promise<void> {
  await client.query(
    `update agent.answers set ask = true where id in (
       select id from agent.answers where team_id = $1 and kind in ('conflict', 'missing') and not ask
       order by money desc, asked desc, id
       limit greatest(0, $2 - (select count(*) from agent.answers where team_id = $1 and kind in ('conflict', 'missing') and ask)))`,
    [teamId, MAX_ASKS],
  );
}

// Swaps in what a run found.
export async function saveRun(db: Db, teamId: number, runId: number, found: BrainAnswer[]): Promise<void> {
  await inTransaction(db, async client => {
    await client.query(`delete from agent.answers where team_id = $1 and not ${KEPT}`, [teamId]);
    for (const row of found) {
      await client.query(
        `insert into agent.answers (team_id, question, topic, kind, answer, sources, options, asked, money)
         select $1, $2, $3, $4, $5, $6, $7, $8, $9
         where not exists (select 1 from agent.answers where team_id = $1 and lower(question) = lower($2))`,
        [teamId, row.question, row.topic, row.kind, row.answer, JSON.stringify(row.sources), JSON.stringify(row.options), row.asked, row.money],
      );
    }
    await pickAsks(client, teamId);
    await client.query("update agent.answer_runs set status = 'ready', input = null, finished_at = now() where id = $1", [runId]);
  });
}

// Saves a second look at some questions. Where the content still doesn't say, an open or skipped one stays as it is, and
// one that used to have an answer goes back to the team.
export async function saveRecheck(db: Db, teamId: number, checked: BrainAnswer[]): Promise<void> {
  await inTransaction(db, async client => {
    for (const row of checked) {
      await client.query(
        `update agent.answers set kind = $3, answer = $4, sources = $5, options = $6, ask = false, stale = false, updated_at = now()
         where team_id = $1 and question = $2 and not wrong and (kind = 'found' or (kind in ('skipped', 'missing', 'conflict') and $3 = 'found'))`,
        [teamId, row.question, row.kind, row.answer, JSON.stringify(row.sources), JSON.stringify(row.options)],
      );
    }
    await pickAsks(client, teamId);
  });
}

type ToCheck = Array<{ question: string; topic: string }>;

// The questions a search doesn't have to find again.
export async function settledQuestions(db: Db, teamId: number): Promise<string[]> {
  const result = await db.query<{ question: string }>(`select question from agent.answers where team_id = $1 and ${KEPT} order by asked desc, id limit $2`, [teamId, MAX_SETTLED]);
  return result.rows.map(row => row.question);
}

// Open and skipped questions the content may answer by now.
export async function openQuestions(db: Db, teamId: number): Promise<ToCheck> {
  const result = await db.query<{ question: string; topic: string }>(
    `select question, topic from agent.answers
     where team_id = $1 and ${KEPT} and not wrong and kind in ('skipped', 'missing', 'conflict') order by asked desc, id limit $2`,
    [teamId, MAX_RECHECK],
  );
  return result.rows;
}

export async function staleQuestions(db: Db, teamId: number): Promise<ToCheck> {
  const result = await db.query<{ question: string; topic: string }>('select question, topic from agent.answers where team_id = $1 and stale order by id limit $2', [
    teamId,
    MAX_RECHECK,
  ]);
  return result.rows;
}

const oneLine = (text: string): string => text.replace(/\s+/g, ' ').trim();

// Marks answers whose page doesn't say it any more. Reading a page again is free and most changes don't touch an
// answer, so only these cost a check.
export async function markStale(db: Db, teamId: number, articles: BrainArticle[]): Promise<number> {
  const found = await db.query<{ id: string; sources: AnswerSource[] }>("select id, sources from agent.answers where team_id = $1 and kind = 'found' and not stale", [teamId]);
  if (found.rows.length === 0) return 0;
  const pages = articles.map(article => oneLine(article.body));
  const stale = found.rows.filter(row => !row.sources.some(source => pages.some(page => page.includes(oneLine(source.passage)))));
  await db.query('update agent.answers set stale = true where id = any($1::bigint[])', [stale.map(row => row.id)]);
  return stale.length;
}

// Saves a person's answer as a snippet, so chat uses it too. Works for any question, so a wrong answer can be put right.
export async function answerQuestion(db: Db, teamId: number, answerId: number, answer: { text: string; question?: string }): Promise<'saved' | 'gone' | 'full'> {
  return inTransaction(db, async client => {
    // Held until the snippet is saved, so pressing Save twice makes one.
    const found = await client.query<{ question: string; snippet_id: string | null }>('select question, snippet_id from agent.answers where team_id = $1 and id = $2 for update', [
      teamId,
      answerId,
    ]);
    const row = found.rows[0];
    if (!row) return 'gone';
    const snippet = { title: (answer.question ?? row.question).slice(0, MAX_SNIPPET_TITLE), body: answer.text };
    const saved = row.snippet_id === null ? await insertSnippet(client, teamId, snippet) : await rewriteSnippet(client, teamId, Number(row.snippet_id), snippet);
    if (saved === 'full') return 'full';
    if (!saved) return 'gone';
    await client.query(
      `update agent.answers set kind = 'answered', answer = $2, sources = '[]', options = '[]', ask = false, stale = false, wrong = false, snippet_id = $3, updated_at = now()
       where id = $1`,
      [answerId, answer.text, saved.id],
    );
    await closeChats(client, answerId, 'done');
    return 'saved';
  });
}

const closeChats = (client: PoolClient, answerId: number, status: 'done' | 'dismissed') =>
  client.query("update agent.gaps set status = $2 where answer_id = $1 and status = 'open'", [answerId, status]);

// Leaves a question for later. An answer that was marked wrong and turns out to be right goes back to how it was.
export async function skipQuestion(db: Db, teamId: number, answerId: number): Promise<boolean> {
  return inTransaction(db, async client => {
    const result = await client.query(
      `update agent.answers set ask = false, wrong = false, updated_at = now(),
         kind = case when not wrong or answer = '' then 'skipped' when snippet_id is null then 'found' else 'answered' end
       where team_id = $1 and id = $2 and kind in ('conflict', 'missing')`,
      [teamId, answerId],
    );
    if (result.rowCount) await closeChats(client, answerId, 'dismissed');
    return Boolean(result.rowCount);
  });
}

// What every voice agent of the team may say. A snippet switched off in Content is left out.
export async function sharedAnswers(db: Db, teamId: number): Promise<Array<{ title: string; body: string }>> {
  const result = await db.query<{ title: string; body: string }>(
    `select a.question as title, coalesce(d.body, a.answer) as body
     from agent.answers a left join agent.knowledge_sources s on s.id = a.snippet_id left join agent.knowledge_documents d on d.source_id = s.id
     where a.team_id = $1 and a.kind in ('found', 'answered') and coalesce(s.use_for_magpie, true)
     order by a.money desc, a.asked desc, a.id`,
    [teamId],
  );
  return result.rows;
}
