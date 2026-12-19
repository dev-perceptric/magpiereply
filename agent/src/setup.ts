import type { Db } from './db.js';
import { IMPORT_KINDS } from './sources.js';

// The AI Agent tab's setup card and Deploy pages: what a team has done, read straight from what they saved.

export type SetupSteps = { channel_on: boolean; content: boolean; tone: boolean; preview: boolean };

export type DeploySummary = {
  content: { websites: number; files: number; snippets: number; imports: number; articles: number };
  guidance: number;
  rules: number;
  procedures: number;
};

export async function setupFor(db: Db, teamId: number): Promise<SetupSteps> {
  const result = await db.query<SetupSteps>(
    `select exists (select 1 from agent.inbox_settings where team_id = $1 and mode <> 'off') as channel_on,
            (exists (select 1 from agent.knowledge_sources where team_id = $1 and use_for_magpie and status = 'ready')
             or exists (select 1 from agent.portals where team_id = $1 and use_for_magpie and articles > 0)) as content,
            exists (select 1 from agent.train_sections where team_id = $1 and state = 'live' and section = 'basics') as tone,
            exists (select 1 from agent.usage where team_id = $1 and kind = 'preview') as preview`,
    [teamId],
  );
  return result.rows[0]!;
}

export async function deploySummaryFor(db: Db, teamId: number): Promise<DeploySummary> {
  const sources = await db.query<{ websites: number; files: number; snippets: number; imports: number }>(
    `select count(*) filter (where kind = 'website')::int as websites,
            count(*) filter (where kind = 'file')::int as files,
            count(*) filter (where kind = 'snippet')::int as snippets,
            count(*) filter (where kind = any($2))::int as imports
     from agent.knowledge_sources where team_id = $1 and use_for_magpie`,
    [teamId, [...IMPORT_KINDS]],
  );
  const portals = await db.query<{ articles: number }>(
    'select coalesce(sum(articles), 0)::int as articles from agent.portals where team_id = $1 and use_for_magpie',
    [teamId],
  );
  const enabled = await db.query<{ section: string; list: string; count: number }>(
    `select s.section, list.key as list, count(*)::int as count
     from agent.train_sections s
     cross join lateral jsonb_each(s.value) as list
     cross join lateral jsonb_array_elements(case when jsonb_typeof(list.value) = 'array' then list.value else '[]'::jsonb end) as item
     where s.team_id = $1 and s.state = 'live' and item ->> 'enabled' = 'true'
     group by s.section, list.key`,
    [teamId],
  );
  const enabledIn = (section: string, list: string) =>
    enabled.rows.find(row => row.section === section && row.list === list)?.count ?? 0;
  return {
    content: { ...sources.rows[0]!, articles: portals.rows[0]!.articles },
    guidance: enabledIn('guidance', 'items'),
    rules: enabledIn('escalation', 'rules'),
    procedures: enabledIn('procedures', 'items'),
  };
}
