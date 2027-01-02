import { findTeam } from '../repo.js';
import { monthSpend } from '../trust.js';
import { trainForBrain } from '../train/for-brain.js';
import { listQuestions } from '../questions.js';
import type { ReplayDeps } from './replay.js';

const LIMIT_REACHED = "Magpie reached this month's spending limit.";

// Answers each of the team's questions with the draft Train, as a customer with no data would ask it, and grades
// the answer against what the team said a good answer is. Nothing is sent anywhere.
export async function runQuestions(deps: ReplayDeps, evalRunId: number): Promise<void> {
  const run = await deps.db.query<{ team_id: string }>('select team_id from agent.eval_runs where id = $1', [evalRunId]);
  const team = run.rows[0] ? await findTeam(deps.db, Number(run.rows[0].team_id)) : null;
  if (!team) return;

  const fail = (message: string) =>
    deps.db.query("update agent.eval_runs set status = 'failed', error = $2, finished_at = now() where id = $1", [evalRunId, message.slice(0, 300)]);
  try {
    const train = await trainForBrain(deps.db, team.id, 'draft', null);
    let cases = 0;
    let passed = 0;
    let cost = 0;
    for (const item of await listQuestions(deps.db, team.id)) {
      if ((await monthSpend(deps.db, team.id)) >= team.monthlyCapUsd) {
        await fail(LIMIT_REACHED);
        return;
      }
      const history = [{ role: 'customer' as const, content: item.question }];
      const now = await deps.brain.runTurn({
        team_id: String(team.id),
        customer: { id: 'preview', name: 'Preview customer', email: null, verified: false },
        history,
        train,
        preview: true,
      });
      const grade = await deps.brain.grade({
        history,
        candidate: now.reply ?? '',
        reference: item.expected,
        unsupported: now.check?.unsupported ?? null,
      });
      cost += Number(now.cost_usd ?? 0) + Number(grade.cost_usd ?? 0);
      cases += 1;
      if (grade.verdict !== 'wrong') passed += 1;
      await deps.db.query(
        `insert into agent.eval_cases (eval_run_id, conversation_id, question_id, question, reference, candidate, verdict, reason)
         values ($1, null, $2, $3, $4, $5, $6, $7)`,
        [evalRunId, item.id, item.question, item.expected, now.reply, grade.verdict, grade.reason],
      );
      await deps.db.query('update agent.eval_runs set cases = $2, passed = $3, cost_usd = $4 where id = $1', [evalRunId, cases, passed, cost]);
    }
    await deps.db.query("update agent.eval_runs set status = 'done', finished_at = now() where id = $1", [evalRunId]);
  } catch (error) {
    await fail((error as Error).message);
    throw error;
  }
}
