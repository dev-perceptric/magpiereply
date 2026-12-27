import { Hono } from 'hono';
import { z } from 'zod';
import type { Db } from './db.js';
import type { HandoffReason } from './handoffs.js';
import type { InternalDeps } from './internal.js';
import { solvedSql } from './overview.js';
import { getAccountState } from './repo.js';

// The Performance page: how Magpie did in a period against the one before it, why chats went to people, and what
// customers thought. A chat belongs to the period it started in.

const HTTP_NOT_FOUND = 404;
const HTTP_UNPROCESSABLE = 422;
// Long enough for a customer to come back when the answer didn't work.
const STAYS_SOLVED = "interval '7 days'";
// 4 and 5 stars, as in the app's own ratings report.
const GOOD_RATING = 4;

const AccountId = z.coerce.number().int().positive();
const Body = z.object({
  days: z.union([z.literal(7), z.literal(30), z.literal(90)]),
  // The team's ratings from both periods. The app keeps them.
  ratings: z.array(z.object({ conversation_id: z.number().int().positive(), rating: z.number().int().min(1).max(5), current: z.boolean() })).max(20_000),
});

const OF_CHAT = 'x.team_id = c.team_id and x.conversation_id = c.conversation_id';
// Magpie answered, wrote a draft or passed the chat on. One it only stayed out of doesn't count.
const WORKED_ON = `(c.auto_replies > 0 or exists (select 1 from agent.drafts x where ${OF_CHAT})
  or exists (select 1 from agent.handoffs x where ${OF_CHAT}))`;
const ANSWERED = `(c.auto_replies > 0 or exists (select 1 from agent.drafts x where ${OF_CHAT} and x.status = 'sent'))`;

// Which chats each number counts. Sessions uses the same ones, so a click shows exactly the chats behind a number.
export const REPORT_GROUPS = {
  handled: WORKED_ON,
  solved: `(${solvedSql('c.')})`,
  handed_off: `(c.handed_off and ${WORKED_ON})`,
  reopened: `(c.solved_at is not null and c.reopened_at <= c.solved_at + ${STAYS_SOLVED})`,
  // Only chats solved at least 7 days ago can say.
  stayed_solved: `(c.solved_at <= now() - ${STAYS_SOLVED} and (c.reopened_at is null or c.reopened_at > c.solved_at + ${STAYS_SOLVED}))`,
  // Magpie answered or a teammate sent its draft, and it didn't solve the chat alone.
  helped: `(${ANSWERED} and not (${solvedSql('c.')}))`,
} as const;
export type ReportGroup = keyof typeof REPORT_GROUPS;
export const GROUP_NAMES = Object.keys(REPORT_GROUPS) as [ReportGroup, ...ReportGroup[]];

interface Counts {
  handled: number;
  solved: number;
  handed_off: number;
  reopened: number;
  stayed_solved: number;
  // How many chats were solved long enough ago to say whether they stayed solved.
  settled: number;
  // The middle one, so a single slow chat doesn't move it. Null when nothing was solved.
  seconds_to_solve: number | null;
}

// Both periods in one read: true is the current one.
async function counts(db: Db, teamId: number, days: number): Promise<{ current: Counts; previous: Counts }> {
  const count = (group: ReportGroup) => `count(*) filter (where ${REPORT_GROUPS[group]})::int as ${group}`;
  const result = await db.query<Counts & { current: boolean }>(
    `select c.created_at > now() - make_interval(days => $2) as current,
            ${(['handled', 'solved', 'handed_off', 'reopened', 'stayed_solved'] as const).map(count).join(', ')},
            count(*) filter (where c.solved_at <= now() - ${STAYS_SOLVED})::int as settled,
            (percentile_cont(0.5) within group (order by extract(epoch from c.solved_at - c.created_at)))::int as seconds_to_solve
     from agent.conversations c
     where c.team_id = $1 and c.created_at > now() - make_interval(days => $2 * 2)
     group by 1`,
    [teamId, days],
  );
  const none: Counts = { handled: 0, solved: 0, handed_off: 0, reopened: 0, stayed_solved: 0, settled: 0, seconds_to_solve: null };
  const of = (wanted: boolean): Counts => {
    const { current: _, ...found } = result.rows.find(row => row.current === wanted) ?? { ...none, current: wanted };
    return found;
  };
  return { current: of(true), previous: of(false) };
}

async function reasons(db: Db, teamId: number, days: number): Promise<Array<{ reason: HandoffReason; count: number; previous: number }>> {
  const inPeriod = 'count(distinct h.conversation_id) filter (where c.created_at';
  const result = await db.query<{ reason: HandoffReason; count: number; previous: number }>(
    `select h.reason, ${inPeriod} > now() - make_interval(days => $2))::int as count,
            ${inPeriod} <= now() - make_interval(days => $2))::int as previous
     from agent.handoffs h join agent.conversations c on c.team_id = h.team_id and c.conversation_id = h.conversation_id
     where h.team_id = $1 and c.created_at > now() - make_interval(days => $2 * 2)
     group by h.reason order by count desc, h.reason`,
    [teamId, days],
  );
  return result.rows;
}

type Score = { rated: number; good: number };
type Scores = Record<'solved' | 'helped' | 'people', Score>;

async function ratings(db: Db, teamId: number, given: z.infer<typeof Body>['ratings']): Promise<{ current: Scores; previous: Scores }> {
  const found = await db.query<{ conversation_id: string; solved: boolean; helped: boolean }>(
    `select c.conversation_id, ${REPORT_GROUPS.solved} as solved, ${REPORT_GROUPS.helped} as helped
     from agent.conversations c where c.team_id = $1 and c.conversation_id = any($2::bigint[])`,
    [teamId, given.map(rating => rating.conversation_id)],
  );
  const groupOf = new Map(found.rows.map(row => [Number(row.conversation_id), row.solved ? 'solved' : row.helped ? 'helped' : 'people'] as const));
  const none = (): Scores => ({ solved: { rated: 0, good: 0 }, helped: { rated: 0, good: 0 }, people: { rated: 0, good: 0 } });
  const scores = { current: none(), previous: none() };
  for (const { conversation_id: id, rating, current } of given) {
    const score = scores[current ? 'current' : 'previous'][groupOf.get(id) ?? 'people'];
    score.rated += 1;
    if (rating >= GOOD_RATING) score.good += 1;
  }
  return scores;
}

export function reportRoutes(deps: Pick<InternalDeps, 'db'>): Hono {
  const routes = new Hono();
  routes.post('/', async c => {
    const accountId = AccountId.safeParse(c.req.param('accountId'));
    const body = Body.safeParse(await c.req.json().catch(() => null));
    if (!accountId.success || !body.success) return c.json({ error: 'invalid request' }, HTTP_UNPROCESSABLE);
    const state = await getAccountState(deps.db, accountId.data);
    if (!state) return c.json({ error: 'not found' }, HTTP_NOT_FOUND);
    const { days } = body.data;
    const [chats, handoffs, rated] = await Promise.all([
      counts(deps.db, state.teamId, days),
      reasons(deps.db, state.teamId, days),
      ratings(deps.db, state.teamId, body.data.ratings),
    ]);
    return c.json({ days, chats, reasons: handoffs, ratings: rated });
  });
  return routes;
}
