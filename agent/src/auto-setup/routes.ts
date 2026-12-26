import { Hono, type Context } from 'hono';
import { z } from 'zod';
import { latestRun } from '../answers/store.js';
import { listPortals } from '../content.js';
import { aiUsage, limitMessage, reserveAiRequest } from '../drafting/limits.js';
import { getSet } from '../drafting/store.js';
import { by, MAX_CONVERSATIONS, PastConversationBody } from '../drafting/routes.js';
import type { InternalDeps } from '../internal.js';
import { getAccountState } from '../repo.js';
import { listSources } from '../sources.js';
import { agentSummary, answersStatus, createSetup, finishSetup, latestSetup } from './store.js';

// The one button on Get started. It starts the setup, and says how far it is and what the agent looks like so far.

const RUNNING = "Magpie is still setting up. It'll be ready in a few minutes.";
const SEARCHING = "Magpie is still looking for answers. Try again once it's done.";
export const NOTHING_TO_READ = 'Add a website, a file or a help center first, or let Magpie read past conversations.';
const NOT_READY = 'Magpie is not set up on this server.';

const Id = z.coerce.number().int().positive();
const StartBody = z.object({ conversations: z.array(PastConversationBody).max(MAX_CONVERSATIONS).default([]), by });

export function autoSetupRoutes(deps: InternalDeps): Hono {
  const { db } = deps;
  const app = new Hono();

  async function teamFor(c: Context): Promise<number | null> {
    const accountId = Id.safeParse(c.req.param('accountId'));
    return accountId.success ? ((await getAccountState(db, accountId.data))?.teamId ?? null) : null;
  }
  async function show(c: Context, teamId: number, status: 200 | 202 = 200) {
    const [setup, answers, agent] = await Promise.all([latestSetup(db, teamId), answersStatus(db, teamId), agentSummary(db, teamId)]);
    const drafted = setup?.setId ? await getSet(db, teamId, setup.setId) : null;
    return c.json(
      {
        setup: setup && { status: setup.status, stage: setup.stage, error: setup.error, missed: drafted?.set.missed_sections ?? [], set_id: setup.setId, created_at: setup.createdAt.toISOString() },
        answers,
        agent,
      },
      status,
    );
  }

  app.get('/', async c => {
    const teamId = await teamFor(c);
    return teamId === null ? c.json({ setup: null, answers: null, agent: null }) : show(c, teamId);
  });

  app.post('/', async c => {
    const teamId = await teamFor(c);
    if (teamId === null) return c.json({ error: 'not found' }, 404);
    const body = StartBody.safeParse(await c.req.json().catch(() => null));
    if (!body.success) return c.json({ error: 'invalid request', issues: body.error.issues }, 422);
    if (!deps.enqueueSetup) return c.json({ error: NOT_READY }, 503);
    if ((await latestSetup(db, teamId))?.status === 'working') return c.json({ error: RUNNING }, 409);
    if ((await latestRun(db, teamId))?.status === 'working') return c.json({ error: SEARCHING }, 409);
    // A website that's still being read counts. The job waits for it.
    const readable = (await listSources(db, teamId)).some(source => source.useForMagpie && (source.status === 'reading' || source.pages > 0));
    const helpCenter = (await listPortals(db, teamId)).some(portal => portal.useForMagpie && portal.articles > 0);
    if (!readable && !helpCenter && body.data.conversations.length === 0) return c.json({ error: NOTHING_TO_READ }, 422);

    const buildUsageId = await reserveAiRequest(db, teamId, 'build');
    if (typeof buildUsageId === 'string') return c.json({ error: limitMessage(buildUsageId, 'build', (await aiUsage(db, teamId)).resets_on) }, 429);
    // With no answer searches left this month, the rest of the setup still runs.
    const answers = await reserveAiRequest(db, teamId, 'answers');
    const answersUsageId = typeof answers === 'number' ? answers : null;
    const giveBack = () => db.query('delete from agent.usage where id = any($1::bigint[])', [[buildUsageId, answersUsageId].filter(id => id !== null)]);

    const setupId = await createSetup(db, teamId, { buildUsageId, answersUsageId, conversations: body.data.conversations, by: body.data.by ?? null });
    if (setupId === null) {
      await giveBack();
      return c.json({ error: RUNNING }, 409);
    }
    try {
      await deps.enqueueSetup(setupId);
    } catch (error) {
      await giveBack();
      await finishSetup(db, setupId, NOT_READY);
      throw error;
    }
    return show(c, teamId, 202);
  });

  return app;
}
