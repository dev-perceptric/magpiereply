import { refreshAgent, type VoiceDeps } from './publisher.js';
import { findAgent, LIMITED } from './store.js';

// Voice when a plan's credits run out. Cartesia can't turn a call away, so the live agent itself changes: it takes
// messages and puts callers through until there are credits again.

// Changes every live agent whose team just ran out of credits, or has some again. Runs each minute, so an agent
// Cartesia couldn't take is tried again.
export async function sweepCallLimits(deps: VoiceDeps): Promise<void> {
  const rows = (
    await deps.db.query<{ id: string; team_id: string }>(
      `select a.id, a.team_id from agent.voice_agents a join agent.teams t on t.id = a.team_id
       where a.live is not null and a.limited <> (${LIMITED}) order by a.id limit 200`,
    )
  ).rows;
  for (const row of rows) {
    const agent = await findAgent(deps.db, Number(row.team_id), Number(row.id));
    if (!agent) continue;
    await refreshAgent(deps, agent).catch(error => console.error(`[voice] agent ${agent.id} not switched:`, (error as Error).message));
  }
}
