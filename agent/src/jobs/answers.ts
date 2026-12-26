import { failRun, saveRecheck, saveRun, listAnswers, skippedQuestions, staleQuestions } from '../answers/store.js';
import type { Db } from '../db.js';
import { saveAiCost } from '../drafting/limits.js';
import type { PastConversation } from '../drafting/types.js';
import { ANSWERS_EXPIRE_SECONDS } from '../queue.js';
import { findTeam, teamForSync } from '../repo.js';
import { monthSpend } from '../trust.js';
import { syncTeam, type SyncDeps } from './sync-knowledge.js';

export const ANSWERS_FAILED = "Magpie couldn't finish looking for answers. Try again in a few minutes.";

// Finds what customers ask most and what the content says to each. Questions a person skipped get a second look,
// because the website may answer them by now.
// `isSynced` is for a setup, which sends the brain the newest content once, for this and the drafts.
export async function runAnswers(deps: SyncDeps, runId: number, { isSynced = false } = {}): Promise<void> {
  const { db, brain } = deps;
  const found = await db.query<{ team_id: string; usage_id: string | null; input: { conversations?: PastConversation[] } | null }>(
    "select team_id, usage_id, input from agent.answer_runs where id = $1 and status = 'working'",
    [runId],
  );
  const run = found.rows[0];
  if (!run) return;
  const teamId = Number(run.team_id);
  try {
    if (!isSynced) {
      const team = await teamForSync(db, teamId);
      if (!team) throw new Error(`team ${teamId} is gone`);
      await syncTeam(deps, team);
    }
    const answered = (await listAnswers(db, teamId)).filter(answer => answer.kind === 'answered').map(answer => answer.question);
    const skipped = await skippedQuestions(db, teamId);
    const result = await brain.answers({
      team_id: String(teamId),
      conversations: run.input?.conversations ?? [],
      settled: [...answered, ...skipped.map(item => item.question)],
    });
    let cost = Number(result.cost_usd);
    // The real cost goes on the reserved row before anything else can fail.
    if (run.usage_id !== null) await saveAiCost(db, Number(run.usage_id), cost);
    await saveRun(db, teamId, runId, result.questions);
    if (skipped.length > 0) {
      const again = await brain.answers({ team_id: String(teamId), conversations: [], settled: [], recheck: skipped });
      cost += Number(again.cost_usd);
      if (run.usage_id !== null) await saveAiCost(db, Number(run.usage_id), cost);
      await saveRecheck(db, teamId, again.questions);
    }
    await deps.refreshVoice(teamId);
  } catch (error) {
    // The place in the month stays used, so a failing search can't be retried without limit.
    console.error(`[answers] run ${runId} failed:`, error instanceof Error ? error.message : error);
    await failRun(db, runId, ANSWERS_FAILED);
  }
}

// Checks only the answers whose page changed. Nobody asked for it, so it stops at the team's monthly spending limit.
export async function recheckAnswers(deps: Pick<SyncDeps, 'db' | 'brain' | 'refreshVoice'>, teamId: number): Promise<void> {
  const { db, brain } = deps;
  const recheck = await staleQuestions(db, teamId);
  const team = await findTeam(db, teamId);
  if (!team || recheck.length === 0 || (await monthSpend(db, teamId)) >= team.monthlyCapUsd) return;
  const result = await brain.answers({ team_id: String(teamId), conversations: [], settled: [], recheck });
  await db.query("insert into agent.usage (team_id, kind, cost_usd) values ($1, 'recheck', $2)", [teamId, Number(result.cost_usd)]);
  await saveRecheck(db, teamId, result.questions);
  await deps.refreshVoice(teamId);
}

// Ends runs whose job never came back, such as after a restart in the middle of one.
export async function failStuckRuns(db: Db): Promise<number> {
  const result = await db.query(
    `update agent.answer_runs set status = 'failed', error = $1, input = null, finished_at = now()
     where status = 'working' and created_at < now() - make_interval(secs => $2::int)`,
    [ANSWERS_FAILED, ANSWERS_EXPIRE_SECONDS],
  );
  return result.rowCount ?? 0;
}
