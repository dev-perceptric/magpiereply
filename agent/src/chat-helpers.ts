import { Hono } from 'hono';
import { z } from 'zod';
import type { BrainClient, BrainSorted, BrainSortRequest } from './brain.js';
import type { InternalDeps } from './internal.js';
import { getAccountState } from './repo.js';
import { getSection } from './train/sections.js';
import { getFlag, isNearCap } from './trust.js';

// Small jobs the app asks for around a chat, one Claude call each. The app sends the chat and keeps the result;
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

const SortBody = z.object({
  // Usually one. A new topic's preview and its first look back read up to 20.
  chats: z
    .array(
      z.object({
        id: z.number().int().positive(),
        history: z.array(Message).min(1),
        about: z.string().min(1).max(4_000).optional(),
        new_messages: z.number().int().positive().optional(),
      }),
    )
    .min(1)
    .max(20),
  labels: z.array(z.object({ title: z.string().min(1), description: z.string().nullable() })).max(200),
  priority: z.boolean(),
  questions: z.array(z.object({ text: z.string().min(1).max(500), newest_only: z.boolean() })).max(60),
});
const TranslateBody = z.object({
  texts: z.array(z.string().min(1).max(20_000)).min(1).max(20),
  target: z.string().regex(/^[a-z]{2,3}([-_][A-Za-z]{2,4})?$/),
});
const CHATS_AT_ONCE = 5;
const COST_DECIMALS = 5;

type SortedChat = Omit<BrainSorted, 'cost_usd'> & { id: number };

// Answers the same questions for each chat. One that fails is left out, unless they all do.
async function sortChats(
  brain: BrainClient,
  { chats, ...wanted }: z.infer<typeof SortBody>,
): Promise<{ chats: SortedChat[]; cost_usd: string }> {
  const sorted: SortedChat[] = [];
  let cost = 0;
  let failure: unknown;
  for (let start = 0; start < chats.length; start += CHATS_AT_ONCE) {
    const group = chats.slice(start, start + CHATS_AT_ONCE);
    const results = await Promise.allSettled(group.map(({ id: _, ...chat }) => brain.sort({ ...chat, ...wanted } satisfies BrainSortRequest)));
    results.forEach((result, index) => {
      if (result.status === 'rejected') {
        failure = result.reason;
        return;
      }
      const { cost_usd: costUsd, ...answers } = result.value;
      cost += Number(costUsd);
      sorted.push({ id: group[index]!.id, ...answers });
    });
  }
  if (sorted.length === 0) throw failure;
  return { chats: sorted, cost_usd: cost.toFixed(COST_DECIMALS) };
}

export function chatHelperRoutes(deps: InternalDeps): Hono {
  const routes = new Hono();

  function helper<Body, Result extends { cost_usd: string }>(
    path: string,
    kind: string,
    schema: z.ZodType<Body>,
    run: (brain: BrainClient, body: Body, teamId: number) => Promise<Result>,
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
        const { cost_usd: costUsd, ...result } = await run(deps.brain, body.data, state.teamId);
        await deps.db.query('insert into agent.usage (team_id, kind, cost_usd) values ($1, $2, $3)', [state.teamId, kind, Number(costUsd)]);
        return c.json(result);
      } catch (error) {
        console.error(`[${kind}] team ${state.teamId}: ${(error as Error).message}`);
        return c.json({ error: 'failed' }, HTTP_BAD_GATEWAY);
      }
    });
  }

  helper('/memories', 'memory', MemoriesBody, (brain, body) => brain.memories(body));
  helper('/sort', 'sort', SortBody, sortChats);
  helper('/translate', 'translate', TranslateBody, async (brain, body, teamId) => {
    const glossary = await getSection(deps.db, teamId, 'live', 'glossary');
    const terms = glossary.value.items.filter(item => item.enabled).map(item => item.term);
    return brain.translate({ ...body, terms });
  });

  return routes;
}
