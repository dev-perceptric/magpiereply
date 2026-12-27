import { Hono } from 'hono';
import { z } from 'zod';
import type { BrainClient } from './brain.js';
import type { InternalDeps } from './internal.js';
import { getAccountState } from './repo.js';
import { getFlag, isNearCap } from './trust.js';

// Small jobs the app asks for in the background, one Claude call each. The app sends the chat and keeps the result;
// only the cost is saved here. They stop before the team's monthly limit, so the rest is left for customers.

const HTTP_CONFLICT = 409;
const HTTP_UNPROCESSABLE = 422;
const HTTP_TOO_MANY = 429;
const HTTP_BAD_GATEWAY = 502;
const HTTP_UNAVAILABLE = 503;

const AccountId = z.coerce.number().int().positive();
const Message = z.object({ role: z.enum(['customer', 'agent']), content: z.string().min(1) });
const MemoriesBody = z.object({
  history: z.array(Message).min(1),
  known: z.array(z.object({ id: z.number().int().positive(), content: z.string().min(1).max(200) })).max(20),
});

export function chatHelperRoutes(deps: InternalDeps): Hono {
  const routes = new Hono();

  function helper<Body, Result extends { cost_usd: string }>(
    path: string,
    kind: string,
    schema: z.ZodType<Body>,
    run: (brain: BrainClient, body: Body) => Promise<Result>,
  ): void {
    routes.post(path, async c => {
      const accountId = AccountId.safeParse(c.req.param('accountId'));
      const body = schema.safeParse(await c.req.json().catch(() => null));
      if (!accountId.success || !body.success) return c.json({ error: 'invalid request' }, HTTP_UNPROCESSABLE);
      if (!deps.brain || (await getFlag(deps.db, 'all_paused'))) return c.json({ error: 'not available' }, HTTP_UNAVAILABLE);
      const state = await getAccountState(deps.db, accountId.data);
      if (!state) return c.json({ error: 'not connected' }, HTTP_CONFLICT);
      if (await isNearCap(deps.db, state.teamId)) return c.json({ error: 'close to the monthly limit' }, HTTP_TOO_MANY);
      try {
        const { cost_usd: costUsd, ...result } = await run(deps.brain, body.data);
        await deps.db.query('insert into agent.usage (team_id, kind, cost_usd) values ($1, $2, $3)', [state.teamId, kind, Number(costUsd)]);
        return c.json(result);
      } catch (error) {
        console.error(`[${kind}] team ${state.teamId}: ${(error as Error).message}`);
        return c.json({ error: 'failed' }, HTTP_BAD_GATEWAY);
      }
    });
  }

  helper('/memories', 'memory', MemoriesBody, (brain, body) => brain.memories(body));

  return routes;
}
