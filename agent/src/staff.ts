import { Hono } from 'hono';
import { z } from 'zod';
import { connectionsForTurn, type AppsDeps } from './apps.js';
import type { Db } from './db.js';
import type { InternalDeps } from './internal.js';
import { lookupsForTurn } from './lookups/index.js';
import { getAccountState } from './repo.js';
import { trainForBrain } from './train/for-brain.js';
import { monthSpend, monthStartUtc } from './trust.js';

// Magpie's help for staff: the reply box buttons and Ask Magpie. The app sends the chat and runs its own tools as the
// person who asks. Nothing they ask or read is kept here, only what it cost.

// One press of a button or one question to Ask Magpie is one use, however many model calls it takes.
export const STAFF_USES_PER_MONTH = 2000;
// Staff help stops here, so the last part of the month's limit is left for answering customers.
export const STAFF_SHARE_OF_CAP = 0.8;
// 7_001 to 7_003 are taken (preview.ts, train/releases.ts, drafting/limits.ts).
const STAFF_LOCK = 7_004;

const HTTP_CONFLICT = 409;
const HTTP_UNPROCESSABLE = 422;
const HTTP_TOO_MANY = 429;
const HTTP_BAD_GATEWAY = 502;
const HTTP_UNAVAILABLE = 503;
const NOT_READY = 'Magpie is not set up on this server.';
const FAILED = "Magpie couldn't finish that. Try again in a minute.";
const USED_UP = `Your team used this month's ${STAFF_USES_PER_MONTH.toLocaleString('en-US')} uses of Magpie's help for staff. They come back on the 1st.`;
const NEAR_CAP = "Magpie is close to this month's spending limit, so the rest is kept for customers. An admin can raise it on the Spend page.";

const AccountId = z.coerce.number().int().positive();
const Message = z.object({ role: z.enum(['customer', 'agent']), content: z.string().min(1) });
const WriteBody = z.object({
  operation: z.string().min(1).max(50),
  text: z.string().max(20_000).default(''),
  history: z.array(Message).default([]),
  change: z.object({ result: z.string().min(1).max(20_000), request: z.string().min(1).max(2000) }).nullable().default(null),
  language: z.string().min(1).max(60).default('English'),
  channel: z.enum(['chat', 'email']).default('chat'),
});
// The brain checks the rest of a step.
const StepBody = z.object({
  usage_id: z.number().int().positive().nullable(),
  step: z.looseObject({ chat: z.looseObject({ customer: z.looseObject({ email: z.string().nullish() }).nullish() }).nullish() }),
});

// Takes one of the month's uses, under a per-team lock so parallel requests can't all pass the count.
export async function reserveStaffUse(db: Db, teamId: number, now: Date = new Date()): Promise<{ id: number } | { error: string }> {
  const client = await db.connect();
  try {
    await client.query('begin');
    await client.query('select pg_advisory_xact_lock($1, $2)', [STAFF_LOCK, teamId]);
    const used = await client.query<{ n: number }>(
      "select count(*)::int as n from agent.usage where team_id = $1 and kind = 'staff' and created_at >= $2",
      [teamId, monthStartUtc(now).toISOString()],
    );
    const cap = await client.query<{ monthly_cap_usd: string }>('select monthly_cap_usd from agent.teams where id = $1', [teamId]);
    const nearCap = (await monthSpend(client, teamId, now)) >= Number(cap.rows[0]!.monthly_cap_usd) * STAFF_SHARE_OF_CAP;
    if (used.rows[0]!.n >= STAFF_USES_PER_MONTH || nearCap) {
      await client.query('rollback');
      return { error: nearCap ? NEAR_CAP : USED_UP };
    }
    const row = await client.query<{ id: string }>("insert into agent.usage (team_id, kind, created_at) values ($1, 'staff', $2) returning id", [
      teamId,
      now.toISOString(),
    ]);
    await client.query('commit');
    return { id: Number(row.rows[0]!.id) };
  } catch (error) {
    await client.query('rollback');
    throw error;
  } finally {
    client.release();
  }
}

async function addCost(db: Db, teamId: number, usageId: number, costUsd: string): Promise<void> {
  await db.query("update agent.usage set cost_usd = cost_usd + $3 where id = $1 and team_id = $2 and kind = 'staff'", [usageId, teamId, Number(costUsd)]);
}

export function staffRoutes(deps: InternalDeps): Hono {
  const staff = new Hono();

  staff.post('/write', async c => {
    const accountId = AccountId.safeParse(c.req.param('accountId'));
    const body = WriteBody.safeParse(await c.req.json().catch(() => null));
    if (!accountId.success || !body.success) return c.json({ error: 'invalid request' }, HTTP_UNPROCESSABLE);
    if (!deps.brain) return c.json({ error: NOT_READY }, HTTP_UNAVAILABLE);
    const state = await getAccountState(deps.db, accountId.data);
    if (!state) return c.json({ error: 'not connected' }, HTTP_CONFLICT);
    const use = await reserveStaffUse(deps.db, state.teamId);
    if ('error' in use) return c.json({ error: use.error }, HTTP_TOO_MANY);
    try {
      const train = await trainForBrain(deps.db, state.teamId, 'live');
      const written = await deps.brain.write({ team_id: String(state.teamId), train, ...body.data });
      await addCost(deps.db, state.teamId, use.id, written.cost_usd);
      return c.json({ text: written.text });
    } catch (error) {
      console.error(`[staff] team ${state.teamId}: ${body.data.operation} failed: ${(error as Error).message}`);
      return c.json({ error: FAILED }, HTTP_BAD_GATEWAY);
    }
  });

  staff.post('/step', async c => {
    const accountId = AccountId.safeParse(c.req.param('accountId'));
    const body = StepBody.safeParse(await c.req.json().catch(() => null));
    if (!accountId.success || !body.success) return c.json({ error: 'invalid request' }, HTTP_UNPROCESSABLE);
    if (!deps.brain) return c.json({ error: NOT_READY }, HTTP_UNAVAILABLE);
    const state = await getAccountState(deps.db, accountId.data);
    if (!state) return c.json({ error: 'not connected' }, HTTP_CONFLICT);
    const { teamId } = state;
    const use = body.data.usage_id === null ? await reserveStaffUse(deps.db, teamId) : { id: body.data.usage_id };
    if ('error' in use) return c.json({ error: use.error }, HTTP_TOO_MANY);
    try {
      const appsDeps: AppsDeps | null = deps.apps ? { db: deps.db, encryptionKey: deps.encryptionKey, ...deps.apps } : null;
      // A teammate may look up the customer of the chat they have open, signed in or not.
      const email = body.data.step.chat?.customer?.email ?? null;
      const step = await deps.brain.staffStep({
        ...body.data.step,
        team_id: String(teamId),
        train: await trainForBrain(deps.db, teamId, 'live'),
        connections: appsDeps ? await connectionsForTurn(appsDeps, teamId) : [],
        lookups: appsDeps ? await lookupsForTurn(appsDeps, teamId, { email, verified: true }) : undefined,
      });
      await addCost(deps.db, teamId, use.id, step.cost_usd);
      const { cost_usd: _, ...forApp } = step;
      return c.json({ usage_id: use.id, ...forApp });
    } catch (error) {
      console.error(`[staff] team ${teamId}: Ask Magpie failed: ${(error as Error).message}`);
      return c.json({ error: FAILED }, HTTP_BAD_GATEWAY);
    }
  });

  return staff;
}
