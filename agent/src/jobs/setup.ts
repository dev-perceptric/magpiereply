import { startRun } from '../answers/store.js';
import { NOTHING_TO_READ } from '../auto-setup/routes.js';
import { findSetup, finishSetup, startLearning, touchSetup, type Setup } from '../auto-setup/store.js';
import { listPortals } from '../content.js';
import type { Db } from '../db.js';
import { keepNewIn } from '../drafting/apply.js';
import { createSet, getSet, SET_FULL } from '../drafting/store.js';
import { SETUP_EXPIRE_SECONDS } from '../queue.js';
import { teamForSync } from '../repo.js';
import { listSources } from '../sources.js';
import { runAnswers } from './answers.js';
import { BUILD_FAILED, runBuild } from './build.js';
import { syncTeam, type SyncDeps } from './sync-knowledge.js';

// One-button setup. It waits for the content to be read, finds answers and drafts the agent side by side, then puts the
// drafts in place. Nothing is live until a person publishes.

export const SETUP_FAILED = "Magpie couldn't finish setting up. Try again in a few minutes.";
// Longer than a website takes to read. After this it goes on with what's there.
const READING_LIMIT_MS = 20 * 60 * 1000;

// `wait` queues the same setup again in a few seconds.
export type SetupDeps = SyncDeps & { wait: (setupId: number) => Promise<void> };

// What hasn't been spent goes back to the month.
async function giveBack(db: Db, setup: Setup): Promise<void> {
  await db.query('delete from agent.usage where id = any($1::bigint[])', [[setup.buildUsageId, setup.answersUsageId].filter(id => id !== null)]);
}

export async function runSetup(deps: SetupDeps, setupId: number): Promise<void> {
  const { db } = deps;
  const setup = await findSetup(db, setupId);
  if (!setup || setup.status !== 'working' || setup.stage !== 'reading') return;
  const { teamId } = setup;
  let hasStarted = false;
  const stop = async (reason: string) => {
    await giveBack(db, setup);
    await finishSetup(db, setupId, reason);
  };
  try {
    const sources = await listSources(db, teamId);
    if (sources.some(source => source.status === 'reading') && Date.now() - setup.createdAt.getTime() < READING_LIMIT_MS) {
      await touchSetup(db, setupId);
      await deps.wait(setupId);
      return;
    }
    const readable = sources.some(source => source.useForMagpie && source.pages > 0);
    const helpCenter = (await listPortals(db, teamId)).some(portal => portal.useForMagpie && portal.articles > 0);
    if (!readable && !helpCenter && setup.conversations.length === 0) return await stop(sources.find(source => source.error)?.error ?? NOTHING_TO_READ);

    const team = await teamForSync(db, teamId);
    if (!team) throw new Error(`team ${teamId} is gone`);
    await syncTeam(deps, team);

    const input = { conversations: setup.conversations };
    hasStarted = true;
    const setId = await createSet(db, teamId, { origin: 'build', by: setup.by, usageId: setup.buildUsageId, input });
    if (typeof setId === 'string') return await stop(setId === 'full' ? SET_FULL : SETUP_FAILED);
    const runId = setup.answersUsageId === null ? null : await startRun(db, teamId, { usageId: setup.answersUsageId, input });
    // Someone started a search of their own in between, so this one isn't needed.
    if (runId === null && setup.answersUsageId !== null) await db.query('delete from agent.usage where id = $1', [setup.answersUsageId]);
    await startLearning(db, setupId, { setId, runId });
    // Each saves its own cost and says so itself when it fails.
    await Promise.all([runId === null ? undefined : runAnswers(deps, runId, { isSynced: true }), runBuild(deps, setId)]);

    if ((await getSet(db, teamId, setId))?.set.status !== 'ready') return await finishSetup(db, setupId, BUILD_FAILED);
    await keepNewIn(db, teamId, setId, setup.by);
    await finishSetup(db, setupId);
  } catch (error) {
    console.error(`[setup] ${setupId} failed:`, error instanceof Error ? error.message : error);
    // Once the AI has started, the places stay used, so a failing setup can't be retried without limit.
    if (hasStarted) await finishSetup(db, setupId, SETUP_FAILED);
    else await stop(SETUP_FAILED);
  }
}

// Ends setups whose job never came back, such as after a restart in the middle of one.
export async function failStuckSetups(db: Db): Promise<number> {
  const result = await db.query(
    `update agent.setups set status = 'failed', error = $1, input = null, finished_at = now()
     where status = 'working' and updated_at < now() - make_interval(secs => $2::int)`,
    [SETUP_FAILED, SETUP_EXPIRE_SECONDS],
  );
  return result.rowCount ?? 0;
}
