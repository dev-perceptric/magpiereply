import type { Db } from '../db.js';
import { BUILD_EXPIRE_SECONDS, DRAFT_EXPIRE_SECONDS, TEST_EXPIRE_SECONDS } from '../queue.js';
import { BUILD_FAILED } from './build.js';
import { DRAFT_FAILED } from './draft.js';

// Ends change sets whose job never came back, such as after a restart in the middle of a build. Only the job moves a set
// out of "working" and it isn't tried again, so without this the page would wait forever.
export async function failStuckSets(db: Db): Promise<number> {
  // The conversations a set read go too, as when a job ends it.
  const result = await db.query(
    `update agent.change_sets
     set status = 'failed', error = case when origin = 'build' then $1 else $2 end, stage = null, input = null, finished_at = now()
     where status = 'working'
       and created_at < now() - make_interval(secs => case when origin = 'build' then $3::int else $4::int end)`,
    [BUILD_FAILED, DRAFT_FAILED, BUILD_EXPIRE_SECONDS, DRAFT_EXPIRE_SECONDS],
  );
  return result.rowCount ?? 0;
}

// The same for replay and question tests: one left running keeps the team from starting another.
export async function failStuckTests(db: Db): Promise<number> {
  const result = await db.query(
    `update agent.eval_runs set status = 'failed', error = $1, finished_at = now()
     where status = 'running' and started_at < now() - make_interval(secs => $2)`,
    ["The test was cut off. Run it again.", TEST_EXPIRE_SECONDS],
  );
  return result.rowCount ?? 0;
}
