import { Hono } from 'hono';
import { z } from 'zod';
import type { InternalDeps } from './internal.js';
import { findTeam, getAccountState } from './repo.js';
import { monthSpend } from './trust.js';

const HTTP_BAD_REQUEST = 400;
const HTTP_NOT_FOUND = 404;
const HTTP_UNPROCESSABLE = 422;
const TOP_CONVERSATIONS = 10;

const AccountId = z.coerce.number().int().positive();
const Query = z.object({ days: z.enum(['7', '30', '90']).default('30').transform(Number) });

export function spendRoutes(deps: InternalDeps): Hono {
  const spend = new Hono();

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
    // The range is the last `days` UTC days, today included.
    const since = `date_trunc('day', now() at time zone 'UTC') at time zone 'UTC' - make_interval(days => $2)`;
    const rangeArgs = [teamId, days - 1];

    const [daily, channels, top, tests, preview, month] = await Promise.all([
      deps.db.query<{ date: string; cost_usd: string }>(
        `select to_char(d.day, 'YYYY-MM-DD') as date, coalesce(sum(t.cost_usd), 0)::text as cost_usd
           from generate_series((${since}) at time zone 'UTC', (now() at time zone 'UTC')::date, interval '1 day') as d(day)
           left join agent.turns t on t.team_id = $1 and t.created_at >= (${since})
             and (t.created_at at time zone 'UTC')::date = d.day::date
          group by d.day order by d.day`,
        rangeArgs,
      ),
      deps.db.query<{ channel: string; cost_usd: string }>(
        `select channel, sum(cost_usd)::text as cost_usd from agent.turns
          where team_id = $1 and created_at >= (${since}) group by channel order by sum(cost_usd) desc, channel`,
        rangeArgs,
      ),
      deps.db.query<{ conversation_id: string; turns: string; cost_usd: string }>(
        `select conversation_id, count(*) as turns, sum(cost_usd)::text as cost_usd from agent.turns
          where team_id = $1 and created_at >= (${since})
          group by conversation_id order by sum(cost_usd) desc, conversation_id desc limit ${TOP_CONVERSATIONS}`,
        rangeArgs,
      ),
      deps.db.query<{ total: string }>(
        `select coalesce(sum(cost_usd), 0)::text as total from agent.eval_runs where team_id = $1 and started_at >= (${since})`,
        rangeArgs,
      ),
      deps.db.query<{ total: string }>(
        `select coalesce(sum(cost_usd), 0)::text as total from agent.usage where team_id = $1 and created_at >= (${since})`,
        rangeArgs,
      ),
      monthSpend(deps.db, teamId),
    ]);

    return c.json({
      days: daily.rows.map(row => ({ date: row.date, cost_usd: row.cost_usd })),
      channels: channels.rows,
      top_conversations: top.rows.map(row => ({ conversation_id: Number(row.conversation_id), turns: Number(row.turns), cost_usd: row.cost_usd })),
      other: { tests_usd: tests.rows[0]!.total, preview_usd: preview.rows[0]!.total },
      month: { cost_usd: month, cap_usd: team.monthlyCapUsd, cap_reached: month >= team.monthlyCapUsd },
      conversation_cap_usd: team.conversationCapUsd === null ? null : String(team.conversationCapUsd),
    });
  });

  return spend;
}
