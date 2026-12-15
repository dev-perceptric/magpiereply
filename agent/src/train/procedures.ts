import { PROVIDERS, isProvider } from '../apps.js';
import type { Procedure, Step } from './types.js';

export type ProcedureProblem = { stepId: string | null; message: string };

// Checks a procedure's steps, nested ones included. `providers` are the connected apps (lower case ids), `teams` the account's team names.
export function checkProcedure(procedure: Procedure, ctx: { providers: string[]; teams: string[] }): ProcedureProblem[] {
  const teams = ctx.teams.map(team => team.toLowerCase());
  const problems: ProcedureProblem[] = [];
  const report = (step: Step, message: string) => problems.push({ stepId: step.id, message });

  const walk = (steps: Step[]) => {
    for (const step of steps) {
      if (step.kind !== 'end' && step.text.trim() === '') report(step, 'Write what Magpie should do in this step.');
      if (step.kind === 'tool') {
        if (!step.tool) report(step, 'Pick the app Magpie should look in.');
        else if (!ctx.providers.includes(step.tool)) report(step, `Connect ${isProvider(step.tool) ? PROVIDERS[step.tool].name : step.tool} to use this step.`);
      }
      if (step.kind === 'hand_off' && step.team && !teams.includes(step.team.toLowerCase())) report(step, `There is no team called ${step.team}.`);
      if (step.kind === 'condition' && (step.then ?? []).length === 0) report(step, 'Add at least one step for when this is true.');
      walk(step.then ?? []);
      walk(step.otherwise ?? []);
    }
  };
  walk(procedure.steps);
  return problems;
}

// The enabled procedures for a channel. A null inbox (previews, replays) keeps every enabled one.
export function proceduresFor(items: Procedure[], inboxId: number | null): Procedure[] {
  return items.filter(item => item.enabled && (inboxId === null || item.inbox_ids === 'all' || item.inbox_ids.includes(inboxId)));
}
