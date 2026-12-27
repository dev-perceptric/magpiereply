import type { PoolClient } from 'pg';
import { inTransaction, type Db } from './db.js';
import { toSource, SOURCE_COLUMNS, type KnowledgeSource, type SourceRow } from './sources.js';

// What a team gives Magpie to read besides files and websites: short snippets it writes itself, and the help
// centers it already has. Each can be switched off ("Use for Magpie") without deleting it.

export const MAX_SNIPPETS = 200;
export const MAX_SNIPPET_TITLE = 120;
export const MAX_SNIPPET_BODY = 5000;

interface SnippetInput {
  title: string;
  body: string;
}

// Returns 'full' when the team already has the most snippets it may keep.
export async function addSnippet(db: Db, teamId: number, input: SnippetInput): Promise<KnowledgeSource | 'full'> {
  return inTransaction(db, client => insertSnippet(client, teamId, input));
}

// The same save inside a transaction that's already open.
export async function insertSnippet(client: PoolClient, teamId: number, input: SnippetInput): Promise<KnowledgeSource | 'full'> {
  // One snippet at a time per team, so two saves can't both pass the limit.
  await client.query('select pg_advisory_xact_lock($1)', [teamId]);
  const count = await client.query<{ count: string }>("select count(*) from agent.knowledge_sources where team_id = $1 and kind = 'snippet'", [teamId]);
  if (Number(count.rows[0]!.count) >= MAX_SNIPPETS) return 'full';
  const inserted = await client.query<SourceRow>(
    `insert into agent.knowledge_sources (team_id, kind, title, status, pages, read_at) values ($1, 'snippet', $2, 'ready', 1, now())
     returning ${SOURCE_COLUMNS}`,
    [teamId, input.title],
  );
  const row = inserted.rows[0]!;
  await client.query('insert into agent.knowledge_documents (source_id, url, title, body) values ($1, null, $2, $3)', [row.id, input.title, input.body]);
  return toSource(row);
}

// Returns null when the snippet isn't this team's.
export async function updateSnippet(db: Db, teamId: number, sourceId: number, input: SnippetInput): Promise<KnowledgeSource | null> {
  return inTransaction(db, client => rewriteSnippet(client, teamId, sourceId, input));
}

export async function rewriteSnippet(client: PoolClient, teamId: number, sourceId: number, input: SnippetInput): Promise<KnowledgeSource | null> {
  const updated = await client.query<SourceRow>(
    `update agent.knowledge_sources set title = $3, updated_at = now() where id = $1 and team_id = $2 and kind = 'snippet'
     returning ${SOURCE_COLUMNS}`,
    [sourceId, teamId, input.title],
  );
  const row = updated.rows[0];
  if (!row) return null;
  await client.query('delete from agent.knowledge_documents where source_id = $1', [sourceId]);
  await client.query('insert into agent.knowledge_documents (source_id, url, title, body) values ($1, null, $2, $3)', [sourceId, input.title, input.body]);
  return toSource(row);
}

export async function setSourceUse(db: Db, teamId: number, sourceId: number, use: boolean): Promise<KnowledgeSource | null> {
  const result = await db.query<SourceRow>(
    `update agent.knowledge_sources set use_for_magpie = $3, updated_at = now() where id = $1 and team_id = $2 returning ${SOURCE_COLUMNS}`,
    [sourceId, teamId, use],
  );
  return result.rows[0] ? toSource(result.rows[0]) : null;
}

export interface Portal {
  slug: string;
  name: string;
  articles: number;
  useForMagpie: boolean;
}

export async function listPortals(db: Db, teamId: number): Promise<Portal[]> {
  const result = await db.query<{ slug: string; name: string; articles: number; use_for_magpie: boolean }>(
    'select slug, name, articles, use_for_magpie from agent.portals where team_id = $1 order by slug',
    [teamId],
  );
  return result.rows.map(row => ({ slug: row.slug, name: row.name, articles: row.articles, useForMagpie: row.use_for_magpie }));
}

// Returns false when the team has no help center with this slug.
export async function setPortalUse(db: Db, teamId: number, slug: string, use: boolean): Promise<boolean> {
  const result = await db.query('update agent.portals set use_for_magpie = $3 where team_id = $1 and slug = $2', [teamId, slug, use]);
  return (result.rowCount ?? 0) > 0;
}

// Records what a sync read. A help center that is new defaults to on; one the team switched off stays off.
export async function savePortals(db: Db, teamId: number, portals: Array<{ slug: string; name: string; articles: number }>): Promise<void> {
  for (const portal of portals) {
    await db.query(
      `insert into agent.portals (team_id, slug, name, articles, synced_at) values ($1, $2, $3, $4, now())
       on conflict (team_id, slug) do update set name = excluded.name, articles = excluded.articles, synced_at = now()`,
      [teamId, portal.slug, portal.name, portal.articles],
    );
  }
  // A help center that is gone from the app drops out of the list.
  await db.query('delete from agent.portals where team_id = $1 and not (slug = any($2::text[]))', [teamId, portals.map(portal => portal.slug)]);
}

// Questions Magpie could not answer from what it knows, for the team to fill in.

export const MAX_GAP_QUESTION = 1000;
const MAX_GAP_ANSWER = MAX_SNIPPET_BODY;

export type Gap = { id: number; question: string; answer: string | null; suggestedBy: string | null; voiceAgentId: number | null };

export async function recordGap(db: Db, teamId: number, gap: { conversationId: number; runId: number; question: string }): Promise<void> {
  await db.query(
    `insert into agent.gaps (team_id, conversation_id, run_id, question) values ($1, $2, $3, $4)
     on conflict (team_id, conversation_id) do nothing`,
    [teamId, gap.conversationId, gap.runId, gap.question.slice(0, MAX_GAP_QUESTION)],
  );
}

// A teammate replied. The first reply is the answer to what Magpie missed; later ones don't replace it. Where Magpie
// had nothing to do, the chat is kept to learn its question from, once the teammate is done.
export async function learnFromReply(db: Db, teamId: number, conversationId: number, answer: string, isMagpieOn: boolean): Promise<void> {
  const updated = await db.query(
    `update agent.gaps set answer = coalesce(answer, $3), learn_at = case when answer is null or learn_at is not null then now() + interval '1 hour' end
     where team_id = $1 and conversation_id = $2 and status = 'open' and not (source = 'person' and learn_at is null)`,
    [teamId, conversationId, answer.slice(0, MAX_GAP_ANSWER)],
  );
  if (updated.rowCount || !isMagpieOn) return;
  await db.query(
    `insert into agent.gaps (team_id, conversation_id, question, source) values ($1, $2, '', 'person')
     on conflict (team_id, conversation_id) do nothing`,
    [teamId, conversationId],
  );
}

// A teammate says Magpie's answer is wrong. It replaces whatever was noted about this chat before.
export async function reportWrong(db: Db, teamId: number, report: { conversationId: number; question: string; reply: string }): Promise<void> {
  await db.query(
    `insert into agent.gaps (team_id, conversation_id, question, wrong_reply, source, learn_at) values ($1, $2, $3, $4, 'wrong', now())
     on conflict (team_id, conversation_id) do update set question = excluded.question, wrong_reply = excluded.wrong_reply, source = 'wrong',
       learn_at = now(), status = 'open', answer = null, suggested_by = null, answer_id = null`,
    [teamId, report.conversationId, report.question.slice(0, MAX_GAP_QUESTION), report.reply.slice(0, MAX_GAP_ANSWER)],
  );
}

// A teammate's own wording, for an admin to approve on the Answers page.
export async function suggestAnswer(
  db: Db,
  teamId: number,
  gapId: number,
  suggestion: { conversationId: number; question: string; answer: string; by: string },
): Promise<boolean> {
  const result = await db.query(
    `update agent.gaps set question = $4, answer = $5, suggested_by = $6, learn_at = now()
     where id = $1 and team_id = $2 and conversation_id = $3 and status = 'open' and source <> 'person'`,
    [gapId, teamId, suggestion.conversationId, suggestion.question, suggestion.answer, suggestion.by],
  );
  return Boolean(result.rowCount);
}

// One conversation's open gap, for the AI training card in the inbox.
export async function gapsIn(db: Db, teamId: number, conversationId: number): Promise<Gap[]> {
  const result = await db.query<{ id: string; question: string; answer: string | null; suggested_by: string | null; voice_agent_id: string | null }>(
    `select id, question, answer, suggested_by, voice_agent_id from agent.gaps
     where team_id = $1 and conversation_id = $2 and status = 'open' and source <> 'person'`,
    [teamId, conversationId],
  );
  return result.rows.map(row => ({
    id: Number(row.id),
    question: row.question,
    answer: row.answer,
    suggestedBy: row.suggested_by,
    voiceAgentId: row.voice_agent_id === null ? null : Number(row.voice_agent_id),
  }));
}

// Returns false when the conversation has no open gap with this id.
export async function dismissGap(db: Db, teamId: number, conversationId: number, gapId: number): Promise<boolean> {
  const result = await db.query("update agent.gaps set status = 'dismissed' where id = $1 and team_id = $2 and conversation_id = $3 and status = 'open'", [
    gapId,
    teamId,
    conversationId,
  ]);
  return Boolean(result.rowCount);
}

// Answered from the training card.
export async function finishGap(db: Db, teamId: number, gapId: number): Promise<void> {
  await db.query("update agent.gaps set status = 'done' where id = $1 and team_id = $2 and status = 'open'", [gapId, teamId]);
}

// The question on the Answers page a gap belongs to, once it has been read.
export async function answerIdOf(db: Db, teamId: number, gapId: number): Promise<number | null> {
  const result = await db.query<{ answer_id: string | null }>('select answer_id from agent.gaps where id = $1 and team_id = $2', [gapId, teamId]);
  return result.rows[0]?.answer_id ? Number(result.rows[0].answer_id) : null;
}

// The stored text of each of the team's snippets, by source id, in one query.
export async function snippetBodies(db: Db, teamId: number): Promise<Map<number, string>> {
  const result = await db.query<{ source_id: number; body: string }>(
    `select d.source_id, d.body from agent.knowledge_documents d join agent.knowledge_sources s on s.id = d.source_id
     where s.team_id = $1 and s.kind = 'snippet' order by d.id`,
    [teamId],
  );
  return new Map(result.rows.map(row => [Number(row.source_id), row.body]));
}
