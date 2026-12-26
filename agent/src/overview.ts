import { listAnswers } from './answers/store.js';
import { importAppName, isProvider, PROVIDERS } from './apps.js';
import type { Db } from './db.js';
import { isImportKind } from './sources.js';
import { unpublishedSections } from './train/sections.js';
import { listEvalRuns } from './jobs/replay.js';
import { findTeam } from './repo.js';
import { AUTO_MIN_PASS_RATE, monthSpend } from './trust.js';

// The AI Agent tab's first screen: how Magpie did, week by week, and what needs a person's attention.

const WEEKS = 8;
const TOP_LABELS = 5;
const COST_DECIMALS = 5;
const CAP_DECIMALS = 2;

type Need = {
  kind: 'source_failed' | 'app_failed' | 'test_failing' | 'unpublished' | 'question_open';
  title: string;
  detail: string;
  link: 'knowledge' | 'tests' | 'train' | 'answers';
};

// Solved by Magpie: resolved after Magpie answered, with no person replying and no handoff.
export function solvedSql(alias = ''): string {
  return `${alias}resolved_at is not null and ${alias}auto_replies > 0 and not ${alias}person_replied and not ${alias}handed_off`;
}

async function periodCounts(db: Db, teamId: number, fromDaysAgo: number, toDaysAgo: number) {
  const result = await db.query<{ conversations: number; solved_by_magpie: number; handed_off: number }>(
    `select count(*)::int as conversations,
            count(*) filter (where ${solvedSql()})::int as solved_by_magpie,
            count(*) filter (where handed_off)::int as handed_off
     from agent.conversations
     where team_id = $1 and created_at > now() - make_interval(days => $2) and created_at <= now() - make_interval(days => $3)`,
    [teamId, fromDaysAgo, toDaysAgo],
  );
  return result.rows[0]!;
}

async function weekly(db: Db, teamId: number) {
  const result = await db.query<{ start: string; conversations: number; solved_by_magpie: number }>(
    `select to_char(week.start, 'YYYY-MM-DD') as start,
            count(c.conversation_id)::int as conversations,
            count(c.conversation_id) filter (where ${solvedSql('c.')})::int as solved_by_magpie
     from generate_series(date_trunc('week', now()) - interval '${WEEKS - 1} weeks', date_trunc('week', now()), interval '1 week') as week(start)
     left join agent.conversations c on c.team_id = $1 and date_trunc('week', c.created_at) = week.start
     group by week.start order by week.start`,
    [teamId],
  );
  return result.rows;
}

// The labels Magpie applied most in the last 30 days, counted once per conversation.
// One team-scoped read on turns_team_created_idx (team_id, created_at), cut to 5 rows.
async function topLabels(db: Db, teamId: number) {
  const result = await db.query<{ label: string; conversations: number }>(
    `select label, count(distinct t.conversation_id)::int as conversations
     from agent.turns t cross join lateral unnest(t.labels) as label
     where t.team_id = $1 and t.created_at > now() - interval '30 days'
     group by label order by conversations desc, label limit ${TOP_LABELS}`,
    [teamId],
  );
  return result.rows;
}

// The same month total and cap the Spend page's month bar shows.
async function month(db: Db, teamId: number) {
  const team = await findTeam(db, teamId);
  return {
    cost_usd: (await monthSpend(db, teamId)).toFixed(COST_DECIMALS),
    cap_usd: (team?.monthlyCapUsd ?? 0).toFixed(CAP_DECIMALS),
  };
}

async function needs(db: Db, teamId: number): Promise<Need[]> {
  const found: Need[] = [];
  for (const { ask, question, topic } of await listAnswers(db, teamId)) {
    if (ask) found.push({ kind: 'question_open', title: question, detail: topic, link: 'answers' });
  }
  const sources = await db.query<{ kind: string; name: string | null; error: string | null }>(
    "select kind, coalesce(url, file_name) as name, error from agent.knowledge_sources where team_id = $1 and status = 'failed' order by id",
    [teamId],
  );
  for (const source of sources.rows) {
    // Imports other than Zendesk have no address, so they go by their app's name.
    const name = source.name ?? (isImportKind(source.kind) && source.kind !== 'zendesk' ? importAppName(source.kind) : source.kind);
    found.push({ kind: 'source_failed', title: `Magpie couldn't read ${name}`, detail: source.error ?? 'Try reading it again.', link: 'knowledge' });
  }
  const apps = await db.query<{ provider: string; error: string | null }>(
    "select provider, error from agent.connections where team_id = $1 and status = 'failed' order by id",
    [teamId],
  );
  for (const app of apps.rows) {
    // Import-only apps aren't on the Data page; a lost import sign-in shows on its import instead.
    if (!isProvider(app.provider) || !PROVIDERS[app.provider].usedFor.includes('lookups')) continue;
    found.push({ kind: 'app_failed', title: `${PROVIDERS[app.provider].name} stopped working`, detail: app.error ?? 'Connect it again.', link: 'knowledge' });
  }
  const [latest] = await listEvalRuns(db, teamId);
  if (latest?.status === 'done' && latest.cases > 0 && latest.passed / latest.cases < AUTO_MIN_PASS_RATE) {
    found.push({
      kind: 'test_failing',
      title: `The last replay test passed ${latest.passed} of ${latest.cases}`,
      detail: 'Look at the replies that missed and add what Magpie needs to know.',
      link: 'tests',
    });
  }
  if ((await unpublishedSections(db, teamId)).length > 0) {
    found.push({ kind: 'unpublished', title: "Changes aren't live yet", detail: 'Publish them so customers get them.', link: 'train' });
  }
  return found;
}

export async function overviewFor(db: Db, teamId: number) {
  const last = await periodCounts(db, teamId, 30, 0);
  const previous = await periodCounts(db, teamId, 60, 30);
  return {
    last_30_days: last,
    previous_30_days: { conversations: previous.conversations, solved_by_magpie: previous.solved_by_magpie },
    weeks: await weekly(db, teamId),
    needs: await needs(db, teamId),
    top_labels: await topLabels(db, teamId),
    month: await month(db, teamId),
  };
}
