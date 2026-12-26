import type { Db } from '../db.js';
import { monthSpend, monthStartUtc } from '../trust.js';

export const AI_REQUESTS_PER_MONTH = 100;
export const BUILDS_PER_MONTH = 3;
export const ANSWER_SEARCHES_PER_MONTH = 5;
// 7_001 is PREVIEW_LOCK and 7_002 is RELEASE_LOCK (train/releases.ts).
export const DRAFTING_LOCK = 7_003;

export type AiKind = 'ask' | 'draft' | 'build' | 'answers';
// Ask and Draft share one count. The others have their own.
const LIMITS: Record<AiKind, { kinds: AiKind[]; perMonth: number; name: string }> = {
  ask: { kinds: ['ask', 'draft'], perMonth: AI_REQUESTS_PER_MONTH, name: 'AI requests' },
  draft: { kinds: ['ask', 'draft'], perMonth: AI_REQUESTS_PER_MONTH, name: 'AI requests' },
  build: { kinds: ['build'], perMonth: BUILDS_PER_MONTH, name: 'setups' },
  answers: { kinds: ['answers'], perMonth: ANSWER_SEARCHES_PER_MONTH, name: 'answer searches' },
};
export type Refusal = 'limit' | 'cap';

const nextMonthStart = (now: Date): Date => new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1));

// Takes one of the month's places before the request starts, under a per-team lock so parallel requests can't
// all pass the count. The place is kept when the brain
// fails. Returns the usage row's id, or why the request is refused.
export async function reserveAiRequest(db: Db, teamId: number, kind: AiKind, now: Date = new Date()): Promise<number | Refusal> {
  const client = await db.connect();
  try {
    await client.query('begin');
    await client.query('select pg_advisory_xact_lock($1, $2)', [DRAFTING_LOCK, teamId]);
    const { kinds, perMonth } = LIMITS[kind];
    const used = await client.query<{ n: number }>(
      'select count(*)::int as n from agent.usage where team_id = $1 and kind = any($2) and created_at >= $3 and created_at < $4',
      [teamId, kinds, monthStartUtc(now).toISOString(), nextMonthStart(now).toISOString()],
    );
    if (used.rows[0]!.n >= perMonth) {
      await client.query('rollback');
      return 'limit';
    }
    const cap = await client.query<{ monthly_cap_usd: string }>('select monthly_cap_usd from agent.teams where id = $1', [teamId]);
    if (cap.rows[0] && (await monthSpend(client, teamId, now)) >= Number(cap.rows[0].monthly_cap_usd)) {
      await client.query('rollback');
      return 'cap';
    }
    const row = await client.query<{ id: string }>(
      'insert into agent.usage (team_id, kind, created_at) values ($1, $2, $3) returning id',
      [teamId, kind, now.toISOString()],
    );
    await client.query('commit');
    return Number(row.rows[0]!.id);
  } catch (error) {
    await client.query('rollback');
    throw error;
  } finally {
    client.release();
  }
}

export async function saveAiCost(db: Db, usageId: number, costUsd: number): Promise<void> {
  await db.query('update agent.usage set cost_usd = $2 where id = $1', [usageId, costUsd]);
}

export type AiUsage = { requests_used: number; requests_limit: number; builds_used: number; builds_limit: number; resets_on: string };

export async function aiUsage(db: Db, teamId: number, now: Date = new Date()): Promise<AiUsage> {
  const counts = await db.query<{ requests: number; builds: number }>(
    `select count(*) filter (where kind in ('ask', 'draft'))::int as requests, count(*) filter (where kind = 'build')::int as builds
       from agent.usage where team_id = $1 and created_at >= $2 and created_at < $3`,
    [teamId, monthStartUtc(now).toISOString(), nextMonthStart(now).toISOString()],
  );
  const row = counts.rows[0]!;
  return {
    requests_used: row.requests,
    requests_limit: AI_REQUESTS_PER_MONTH,
    builds_used: row.builds,
    builds_limit: BUILDS_PER_MONTH,
    resets_on: nextMonthStart(now).toISOString().slice(0, 10),
  };
}

export function limitMessage(refusal: Refusal, kind: AiKind, resetsOn: string): string {
  if (refusal === 'cap') return "Magpie reached this month's spending limit. Raise it on the Spend page to keep drafting.";
  const { perMonth, name } = LIMITS[kind];
  return `You've used this month's ${perMonth} ${name}. They come back on ${resetsOn}.`;
}
