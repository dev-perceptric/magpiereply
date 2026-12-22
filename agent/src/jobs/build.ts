import type { Db } from '../db.js';
import { saveAiCost } from '../drafting/limits.js';
import { aiTrainFor, finishSet, saveProposals, setStage } from '../drafting/store.js';
import { AI_SECTIONS, type PastConversation } from '../drafting/types.js';
import { teamForSync } from '../repo.js';
import { syncTeam, type SyncDeps } from './sync-knowledge.js';

// Build my agent: reads the team's content so the brain has the newest, then drafts the whole setup in four stages.

export const BUILD_FAILED = "Magpie couldn't finish building. Try again, or draft one page at a time.";

export type BuildDeps = SyncDeps & { db: Db };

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
    await setStage(db, setId, 'reading');
    const team = await teamForSync(db, teamId);
    if (!team) throw new Error(`team ${teamId} is gone`);
    await syncTeam(deps, team);
    await setStage(db, setId, 'drafting');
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
