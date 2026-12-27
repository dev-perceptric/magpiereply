import { Hono } from 'hono';
import { z } from 'zod';
import type { InternalDeps } from './internal.js';
import { findTeam, getAccountState } from './repo.js';
import { monthSpend, planBudget, monthStartUtc } from './trust.js';

const HTTP_BAD_REQUEST = 400;
const HTTP_NOT_FOUND = 404;
const HTTP_UNPROCESSABLE = 422;
const TOP_CONVERSATIONS = 10;
const DAY_MS = 86_400_000;
const PREVIEW_KINDS = ['preview'];
const DRAFTING_KINDS = ['build', 'ask', 'draft', 'answers', 'recheck', 'learn'];
// Small jobs around a chat, such as checking one that went quiet, and Magpie's help for staff.
const HELPER_KINDS = ['quiet', 'staff', 'memory', 'sort', 'translate'];
const COST_DECIMALS = 5;
const CAP_DECIMALS = 2;

const AccountId = z.coerce.number().int().positive();
const Query = z.object({ days: z.enum(['7', '30', '90']).default('30').transform(Number) });

const utcDay = (now: Date): number => Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
const usd = (value: number): string => value.toFixed(COST_DECIMALS);

export function spendRoutes(deps: InternalDeps): Hono {
  const spend = new Hono();

  // Sum of a cost column for a team between two UTC instants, as text with 5 decimals.
  // `kinds` limits agent.usage to some of its kinds.
  const sumBetween = async (table: string, timeColumn: string, teamId: number, from: Date, to: Date, kinds?: string[]): Promise<string> => {
    const result = await deps.db.query<{ total: string }>(
      `select coalesce(sum(cost_usd), 0)::numeric(14,5)::text as total from agent.${table}
        where team_id = $1 and ${timeColumn} >= $2 and ${timeColumn} < $3${kinds ? ' and kind = any($4)' : ''}`,
      kinds ? [teamId, from.toISOString(), to.toISOString(), kinds] : [teamId, from.toISOString(), to.toISOString()],
    );
    return result.rows[0]!.total;
  };

  spend.get('/', async c => {
    const accountId = AccountId.safeParse(c.req.param('accountId'));
    if (!accountId.success) return c.json({ error: 'invalid account' }, HTTP_UNPROCESSABLE);
    const query = Query.safeParse(c.req.query());
    if (!query.success) return c.json({ error: 'invalid request', issues: query.error.issues }, HTTP_BAD_REQUEST);
    const state = await getAccountState(deps.db, accountId.data);
    if (!state) return c.json({ error: 'not found' }, HTTP_NOT_FOUND);
    const team = (await findTeam(deps.db, state.teamId))!;
    const teamId = team.id;
    const { days } = query.data;

    // The range is the last `days` UTC days, today included; all boundaries are computed here in UTC.
    const now = new Date();
    const end = new Date(utcDay(now) + DAY_MS);
    const start = new Date(end.getTime() - days * DAY_MS);
    const range = [teamId, start.toISOString(), end.toISOString()];
    const monthStart = monthStartUtc(now);
    const monthEnd = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1));

    const [daily, channels, top, tests, preview, drafting, helpers, monthTurns, monthTotal] = await Promise.all([
      deps.db.query<{ date: string; cost_usd: string }>(
        `select to_char(d.day, 'YYYY-MM-DD') as date, coalesce(sum(t.cost_usd), 0)::numeric(14,5)::text as cost_usd
           from generate_series(($2::timestamptz at time zone 'UTC'), ($3::timestamptz at time zone 'UTC') - interval '1 day', interval '1 day') as d(day)
           left join agent.turns t on t.team_id = $1 and t.created_at >= $2 and t.created_at < $3
             and date_trunc('day', t.created_at at time zone 'UTC') = d.day
          group by d.day order by d.day`,
        range,
      ),
      deps.db.query<{ channel: string; cost_usd: string }>(
        `select channel, sum(cost_usd)::numeric(14,5)::text as cost_usd from agent.turns
          where team_id = $1 and created_at >= $2 and created_at < $3 group by channel order by sum(cost_usd) desc, channel`,
        range,
      ),
      deps.db.query<{ conversation_id: string; turns: string; cost_usd: string }>(
        `select conversation_id, count(*) as turns, sum(cost_usd)::numeric(14,5)::text as cost_usd from agent.turns
          where team_id = $1 and created_at >= $2 and created_at < $3
          group by conversation_id order by sum(cost_usd) desc, conversation_id desc limit ${TOP_CONVERSATIONS}`,
        range,
      ),
      sumBetween('eval_runs', 'started_at', teamId, start, end),
      sumBetween('usage', 'created_at', teamId, start, end, PREVIEW_KINDS),
      sumBetween('usage', 'created_at', teamId, start, end, DRAFTING_KINDS),
      sumBetween('usage', 'created_at', teamId, start, end, HELPER_KINDS),
      sumBetween('turns', 'created_at', teamId, monthStart, monthEnd),
      monthSpend(deps.db, teamId, now),
    ]);
    const [monthTests, monthPreview, monthDrafting, monthHelpers, budget] = await Promise.all([
      sumBetween('eval_runs', 'started_at', teamId, monthStart, monthEnd),
      sumBetween('usage', 'created_at', teamId, monthStart, monthEnd, PREVIEW_KINDS),
      sumBetween('usage', 'created_at', teamId, monthStart, monthEnd, DRAFTING_KINDS),
      sumBetween('usage', 'created_at', teamId, monthStart, monthEnd, HELPER_KINDS),
      planBudget(deps.db, teamId),
    ]);

    return c.json({
      days: daily.rows,
      channels: channels.rows,
      top_conversations: top.rows.map(row => ({ conversation_id: Number(row.conversation_id), turns: Number(row.turns), cost_usd: row.cost_usd })),
      other: { tests_usd: tests, preview_usd: preview, drafting_usd: drafting, helpers_usd: helpers },
      // The calendar month so far (UTC). cost_usd is what the monthly cap counts; the parts show where it came from.
      month: {
        cost_usd: usd(monthTotal),
        turns_usd: monthTurns,
        tests_usd: monthTests,
        preview_usd: monthPreview,
        drafting_usd: monthDrafting,
        helpers_usd: monthHelpers,
        cap_usd: team.monthlyCapUsd.toFixed(CAP_DECIMALS),
        cap_reached: monthTotal >= team.monthlyCapUsd,
        // On a paid plan, the most the limit can be.
        plan_budget_usd: budget === null ? null : budget.toFixed(CAP_DECIMALS),
      },
      conversation_cap_usd: team.conversationCapUsd === null ? null : team.conversationCapUsd.toFixed(CAP_DECIMALS),
    });
  });

  return spend;
}
