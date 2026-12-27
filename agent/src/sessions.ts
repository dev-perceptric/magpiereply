import { Hono } from 'hono';
import { z } from 'zod';
import type { InternalDeps } from './internal.js';
import { getAccountState } from './repo.js';
import { solvedSql } from './overview.js';
import { HANDOFF_REASONS } from './handoffs.js';
import { GROUP_NAMES, REPORT_GROUPS } from './report.js';

const HTTP_BAD_REQUEST = 400;
const HTTP_NOT_FOUND = 404;
const HTTP_UNPROCESSABLE = 422;
const MAX_LABEL = 255;
const MAX_MIN_COST = 1_000_000;
const MAX_QUERY = 200;
const PAGE = 50;
const MAX_TURNS = 200;
const DEFAULT_DAYS = 30;
const MAX_RANGE_DAYS = 90;
const DAY_MS = 86_400_000;

const AccountId = z.coerce.number().int().positive();
const ConversationId = z.coerce.number().int().positive();
const Time = z.string().datetime({ offset: true });

const Query = z.object({
  before: Time.optional(),
  channel: z.enum(['chat', 'email']).optional(),
  label: z.string().min(1).max(MAX_LABEL).optional(),
  outcome: z.enum(['solved', 'handed_off', 'open']).optional(),
  handoff: z.enum(['true', 'false']).optional(),
  min_cost: z.coerce.number().min(0).max(MAX_MIN_COST).optional(),
  from: Time.optional(),
  to: Time.optional(),
  // The chats behind a number on the Performance page. Then the dates are about when a chat started.
  group: z.enum(GROUP_NAMES).optional(),
  reason: z.enum(HANDOFF_REASONS).optional(),
  q: z.string().trim().min(1).max(MAX_QUERY).optional(),
});

export interface Session {
  conversation_id: number;
  channel: string;
  inbox_id: number | null;
  first_at: string;
  last_at: string;
  turns: number;
  cost_usd: string; // 5 decimals, like Spend
  labels: string[];
  handoff: boolean;
  outcome: 'solved' | 'handed_off' | 'open';
  last_reply: string | null;
}

// Microsecond-exact UTC text, so a `before` taken from one page picks up exactly where it stopped.
const isoSql = (expr: string) => `to_char(${expr} at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')`;

// Escapes the LIKE wildcards in a search word: "50%_off" becomes "50\\%\\_off"; text with none ("hello") is unchanged.
const escapeLike = (text: string) => text.replace(/[\\%_]/g, char => `\\${char}`);

export function sessionRoutes(deps: InternalDeps): Hono {
  const sessions = new Hono();

  async function teamIdFor(accountParam: string): Promise<number | 'invalid' | 'missing'> {
    const accountId = AccountId.safeParse(accountParam);
    if (!accountId.success) return 'invalid';
    const state = await getAccountState(deps.db, accountId.data);
    return state ? state.teamId : 'missing';
  }

  sessions.get('/', async c => {
    const teamId = await teamIdFor(c.req.param('accountId') ?? '');
    if (teamId === 'invalid') return c.json({ error: 'invalid account' }, HTTP_UNPROCESSABLE);
    if (teamId === 'missing') return c.json({ error: 'not found' }, HTTP_NOT_FOUND);
    const query = Query.safeParse(c.req.query());
    if (!query.success) return c.json({ error: 'invalid request', issues: query.error.issues }, HTTP_BAD_REQUEST);
    const q = query.data;

    const to = q.to ? new Date(q.to) : new Date();
    const from = q.from ? new Date(q.from) : new Date(to.getTime() - DEFAULT_DAYS * DAY_MS);
    if (from.getTime() > to.getTime()) return c.json({ error: 'from is after to' }, HTTP_BAD_REQUEST);
    if (to.getTime() - from.getTime() > MAX_RANGE_DAYS * DAY_MS) return c.json({ error: 'date range is over 90 days' }, HTTP_BAD_REQUEST);

    const params: unknown[] = [teamId, from.toISOString(), to.toISOString()];
    const add = (value: unknown) => {
      params.push(value);
      return `$${params.length}`;
    };
    const having: string[] = [];

    if (q.q !== undefined) {
      const like = add(`%${escapeLike(q.q)}%`);
      // A conversation id typed as digits: "4521" matches, "45a21" and 16 digits do not.
      const exact = /^\d{1,15}$/.test(q.q) ? `t.conversation_id = ${add(q.q)}::bigint or ` : '';
      having.push(`(${exact}bool_or(t.customer_message ilike ${like} or t.reply ilike ${like}))`);
    }
    if (q.channel) having.push(`bool_or(t.channel = ${add(q.channel)})`);
    if (q.label) having.push(`bool_or(${add(q.label)} = any(t.labels))`);
    if (q.handoff) having.push(`${q.handoff === 'true' ? '' : 'not '}(bool_or(t.handoff) or coalesce(c.handed_off, false))`);
    if (q.min_cost !== undefined) having.push(`sum(t.cost_usd) >= ${add(q.min_cost)}`);
    if (q.before) having.push(`max(t.created_at) < ${add(q.before)}::timestamptz`);
    const outcomeSql = `case when coalesce(c.handed_off, false) then 'handed_off' when coalesce(${solvedSql('c.')}, false) then 'solved' else 'open' end`;
    if (q.outcome) having.push(`${outcomeSql} = ${add(q.outcome)}`);

    const fromReport = q.group !== undefined || q.reason !== undefined;
    const chatFilters = [
      ...(fromReport ? ['c.created_at >= $2 and c.created_at <= $3'] : []),
      ...(q.group ? [REPORT_GROUPS[q.group]] : []),
      ...(q.reason
        ? [`exists (select 1 from agent.handoffs h where h.team_id = c.team_id and h.conversation_id = c.conversation_id and h.reason = ${add(q.reason)})`]
        : []),
    ];
    // A chat that started in the range may have gone on after it.
    const until = fromReport ? '' : ' and x.created_at <= $3';
    const inRange = `x.team_id = $1 and x.created_at >= $2${until}`;
    // The grouped part reads only narrow columns; the wide ones (reply, labels) are looked up for the page's rows alone.
    const result = await deps.db.query<{
      conversation_id: string;
      channel: string;
      inbox_id: string | null;
      first_at: string;
      last_at: string;
      turns: number;
      cost_usd: string;
      labels: string[] | null;
      handoff: boolean;
      outcome: Session['outcome'];
      last_reply: string | null;
    }>(
      `with page as (
         select t.conversation_id, min(t.created_at) as first_at, max(t.created_at) as last_at, count(*)::int as turns,
                coalesce(sum(t.cost_usd), 0)::numeric(14,5)::text as cost_usd,
                (bool_or(t.handoff) or coalesce(c.handed_off, false)) as handoff,
                ${outcomeSql} as outcome
         from agent.turns t
         left join agent.conversations c on c.team_id = t.team_id and c.conversation_id = t.conversation_id
         where t.team_id = $1 and t.created_at >= $2${until.replace('x.', 't.')}${chatFilters.map(filter => ` and ${filter}`).join('')}
         group by t.team_id, t.conversation_id, c.team_id, c.conversation_id
         ${having.length ? `having ${having.join(' and ')}` : ''}
         order by max(t.created_at) desc, t.conversation_id desc
         limit ${PAGE + 1}
       )
       select p.conversation_id, latest.channel, latest.inbox_id, ${isoSql('p.first_at')} as first_at, ${isoSql('p.last_at')} as last_at,
              p.turns, p.cost_usd, labels.labels, p.handoff, p.outcome, reply.last_reply
       from page p
       left join lateral (
         select x.channel, x.inbox_id from agent.turns x
         where ${inRange} and x.conversation_id = p.conversation_id order by x.id desc limit 1
       ) latest on true
       left join lateral (
         select x.reply as last_reply from agent.turns x
         where ${inRange} and x.conversation_id = p.conversation_id and x.reply is not null and x.outcome <> 'failed'
         order by x.id desc limit 1
       ) reply on true
       left join lateral (
         select array_agg(distinct l order by l) as labels from agent.turns x, unnest(x.labels) as l
         where ${inRange} and x.conversation_id = p.conversation_id
       ) labels on true
       order by p.last_at desc, p.conversation_id desc`,
      params,
    );

    const page = result.rows.slice(0, PAGE).map(
      (row): Session => ({
        conversation_id: Number(row.conversation_id),
        channel: row.channel,
        inbox_id: row.inbox_id === null ? null : Number(row.inbox_id),
        first_at: row.first_at,
        last_at: row.last_at,
        turns: row.turns,
        cost_usd: row.cost_usd,
        labels: row.labels ?? [],
        handoff: row.handoff,
        outcome: row.outcome,
        last_reply: row.last_reply,
      }),
    );
    const more = result.rows.length > PAGE;
    return c.json({ sessions: page, next_before: more ? page[page.length - 1]!.last_at : null });
  });

  sessions.get('/:conversationId', async c => {
    const teamId = await teamIdFor(c.req.param('accountId') ?? '');
    if (teamId === 'invalid') return c.json({ error: 'invalid account' }, HTTP_UNPROCESSABLE);
    if (teamId === 'missing') return c.json({ error: 'not found' }, HTTP_NOT_FOUND);
    const conversationId = ConversationId.safeParse(c.req.param('conversationId'));
    if (!conversationId.success) return c.json({ error: 'invalid request' }, HTTP_BAD_REQUEST);

    const result = await deps.db.query<
      Record<string, unknown> & { id: string; run_id: string | null; conversation_id: string; inbox_id: string | null; cost_usd: string; seconds: string | null }
    >(
      `select id, run_id, conversation_id, inbox_id, ${isoSql('created_at')} as created_at, channel, engine, mode, outcome, handoff,
              labels, cost_usd, tokens_in, tokens_out, seconds, reply, customer_message, matched, tools, sources, "check", usage
       from agent.turns
       where team_id = $1 and conversation_id = $2
       order by id desc limit ${MAX_TURNS + 1}`,
      [teamId, conversationId.data],
    );
    if (result.rows.length === 0) return c.json({ error: 'not found' }, HTTP_NOT_FOUND);
    const truncated = result.rows.length > MAX_TURNS;
    return c.json({
      conversation_id: conversationId.data,
      ...(truncated ? { truncated: true } : {}),
      turns: result.rows.slice(0, MAX_TURNS).reverse().map(row => ({
        ...row,
        id: Number(row.id),
        run_id: row.run_id === null ? null : Number(row.run_id),
        conversation_id: Number(row.conversation_id),
        inbox_id: row.inbox_id === null ? null : Number(row.inbox_id),
        seconds: row.seconds === null ? null : Number(row.seconds),
      })),
    });
  });

  return sessions;
}
