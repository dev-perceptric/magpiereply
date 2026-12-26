import type { BrainClient } from '../brain.js';
import type { Db } from '../db.js';
import { saveAiCost } from '../drafting/limits.js';
import { aiTrainFor, finishSet, saveProposals } from '../drafting/store.js';
import { AI_SECTIONS, type PastConversation } from '../drafting/types.js';

// Drafts the agent from the team's content, in four stages. A setup (setup.ts) runs it once the brain has the newest content.

export const BUILD_FAILED = "Magpie couldn't finish drafting your agent. Try again in a few minutes.";

export type BuildDeps = { db: Db; brain: BrainClient };

interface SetRow {
  team_id: string;
  usage_id: string | null;
  status: string;
  input: { conversations?: PastConversation[] } | null;
}

export async function runBuild(deps: BuildDeps, setId: number): Promise<void> {
  const { db, brain } = deps;
  const found = await db.query<SetRow>(
    "select team_id, usage_id, status, input from agent.change_sets where id = $1 and origin = 'build'",
    [setId],
  );
  const set = found.rows[0];
  // A finished set is left alone.
  if (!set || set.status !== 'working') return;
  const teamId = Number(set.team_id);
  try {
    const train = await aiTrainFor(db, teamId);
    const result = await brain.build({ team_id: String(teamId), train, conversations: set.input?.conversations ?? [] });
    // The real cost goes on the reserved row before anything else can fail.
    if (set.usage_id !== null) await saveAiCost(db, Number(set.usage_id), Number(result.cost_usd) || 0);
    const { dropped } = await saveProposals(db, teamId, setId, 'build', result.changes);
    const missed = AI_SECTIONS.filter(section => result.failed_sections?.includes(section));
    if (missed.length > 0) console.warn(`[build] set ${setId}: couldn't draft ${missed.join(', ')}`);
    await finishSet(db, setId, { status: 'ready', dropped, missed });
  } catch (error) {
    // The reservation stays, so a failing build can't be retried without limit.
    console.error(`[build] set ${setId} failed:`, error instanceof Error ? error.message : error);
    await finishSet(db, setId, { status: 'failed', error: BUILD_FAILED });
  }
}
