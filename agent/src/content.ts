import type { Db } from './db.js';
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
  const client = await db.connect();
  try {
    await client.query('begin');
    // One snippet at a time per team, so two saves can't both pass the limit.
    await client.query('select pg_advisory_xact_lock($1)', [teamId]);
    const count = await client.query<{ count: string }>("select count(*) from agent.knowledge_sources where team_id = $1 and kind = 'snippet'", [teamId]);
    if (Number(count.rows[0]!.count) >= MAX_SNIPPETS) {
      await client.query('rollback');
      return 'full';
    }
    const inserted = await client.query<SourceRow>(
      `insert into agent.knowledge_sources (team_id, kind, title, status, pages, read_at) values ($1, 'snippet', $2, 'ready', 1, now())
       returning ${SOURCE_COLUMNS}`,
      [teamId, input.title],
    );
    const row = inserted.rows[0]!;
    await client.query('insert into agent.knowledge_documents (source_id, url, title, body) values ($1, null, $2, $3)', [row.id, input.title, input.body]);
    await client.query('commit');
    return toSource(row);
  } catch (error) {
    await client.query('rollback');
    throw error;
  } finally {
    client.release();
  }
}

// Returns null when the snippet isn't this team's.
export async function updateSnippet(db: Db, teamId: number, sourceId: number, input: SnippetInput): Promise<KnowledgeSource | null> {
  const client = await db.connect();
  try {
    await client.query('begin');
    const updated = await client.query<SourceRow>(
      `update agent.knowledge_sources set title = $3, updated_at = now() where id = $1 and team_id = $2 and kind = 'snippet'
       returning ${SOURCE_COLUMNS}`,
      [sourceId, teamId, input.title],
    );
    const row = updated.rows[0];
    if (!row) {
      await client.query('rollback');
      return null;
    }
    await client.query('delete from agent.knowledge_documents where source_id = $1', [sourceId]);
    await client.query('insert into agent.knowledge_documents (source_id, url, title, body) values ($1, null, $2, $3)', [sourceId, input.title, input.body]);
    await client.query('commit');
    return toSource(row);
  } catch (error) {
    await client.query('rollback');
    throw error;
  } finally {
    client.release();
  }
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
const MAX_GAPS_LISTED = 50;

export type Gap = { id: number; conversationId: number; question: string; answer: string | null; createdAt: string; voiceAgentId: number | null };

export async function recordGap(db: Db, teamId: number, gap: { conversationId: number; runId: number; question: string }): Promise<void> {
  await db.query(
    `insert into agent.gaps (team_id, conversation_id, run_id, question) values ($1, $2, $3, $4)
     on conflict (team_id, conversation_id) do nothing`,
    [teamId, gap.conversationId, gap.runId, gap.question.slice(0, MAX_GAP_QUESTION)],
  );
}

// The first teammate reply is the answer; later ones don't replace it.
export async function answerGap(db: Db, teamId: number, conversationId: number, answer: string): Promise<void> {
  await db.query("update agent.gaps set answer = $3 where team_id = $1 and conversation_id = $2 and answer is null and status = 'open'", [
    teamId,
    conversationId,
    answer.slice(0, MAX_GAP_ANSWER),
  ]);
}

// Open gaps, newest first: the whole team's, or one conversation's for the AI training card in the inbox.
export async function listGaps(db: Db, teamId: number, conversationId?: number): Promise<Gap[]> {
  const result = await db.query<{ id: string; conversation_id: string; question: string; answer: string | null; created_at: Date; voice_agent_id: string | null }>(
    `select id, conversation_id, question, answer, created_at, voice_agent_id from agent.gaps
     where team_id = $1 and status = 'open' and ($3::bigint is null or conversation_id = $3) order by id desc limit $2`,
    [teamId, MAX_GAPS_LISTED, conversationId ?? null],
  );
  return result.rows.map(row => ({
    id: Number(row.id),
    conversationId: Number(row.conversation_id),
    question: row.question,
    answer: row.answer,
    createdAt: row.created_at.toISOString(),
    voiceAgentId: row.voice_agent_id === null ? null : Number(row.voice_agent_id),
  }));
}

// Returns false when the team has no open gap with this id.
export async function closeGap(db: Db, teamId: number, gapId: number, status: 'dismissed' | 'done'): Promise<boolean> {
  const result = await db.query("update agent.gaps set status = $3 where id = $1 and team_id = $2 and status = 'open'", [gapId, teamId, status]);
  return (result.rowCount ?? 0) > 0;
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
