import type { BrainClient } from '../brain.js';
import type { Db } from '../db.js';
import { saveAiCost } from '../drafting/limits.js';
import { aiTrainFor, finishSet, saveProposals } from '../drafting/store.js';
import type { AiSection, Origin, PastConversation } from '../drafting/types.js';
import { turnForAsk } from '../turns.js';

// Ask AI and Draft with AI: one brain call each, run as a job so the web request answers at once.

export const DRAFT_FAILED = "Magpie couldn't draft that. Try again in a moment.";
// The brain answers 422 for more conversations than this.
export const BRAIN_CONVERSATION_CAP = 40;

export interface DraftDeps {
  db: Db;
  brain: BrainClient;
}

// The newest conversations, by id, up to what the brain takes. They stay oldest first.
export function newestConversations(conversations: PastConversation[]): PastConversation[] {
  return [...conversations]
    .sort((a, b) => b.id - a.id)
    .slice(0, BRAIN_CONVERSATION_CAP)
    .reverse();
}

interface SetRow {
  team_id: string;
  origin: Origin;
  section: AiSection | null;
  request: string | null;
  turn_id: string | null;
  usage_id: string | null;
  status: string;
  input: { conversations?: PastConversation[] } | null;
}

export async function runDraft(deps: DraftDeps, setId: number): Promise<void> {
  const { db, brain } = deps;
  const found = await db.query<SetRow>(
    'select team_id, origin, section, request, turn_id, usage_id, status, input from agent.change_sets where id = $1',
    [setId],
  );
  const set = found.rows[0];
  // A finished set, or one another job owns (builds), is left alone.
  if (!set || set.status !== 'working' || (set.origin !== 'ask' && set.origin !== 'draft')) return;
  const teamId = Number(set.team_id);
  try {
    const train = await aiTrainFor(db, teamId);
    let result;
    if (set.origin === 'ask') {
      const turn = set.turn_id === null ? null : await turnForAsk(db, teamId, Number(set.turn_id));
      result = await brain.ask({ team_id: String(teamId), request: set.request ?? '', page: set.section, train, turn });
    } else {
      if (!set.section || set.section === 'basics') throw new Error('Draft with AI needs a page it covers');
      result = await brain.draft({
        team_id: String(teamId),
        section: set.section,
        instructions: set.request ?? '',
        train,
        conversations: newestConversations(set.input?.conversations ?? []),
      });
    }
    // The real cost goes on the reserved row before anything else can fail.
    if (set.usage_id !== null) await saveAiCost(db, Number(set.usage_id), Number(result.cost_usd) || 0);
    const { dropped } = await saveProposals(db, teamId, setId, set.origin, result.changes);
    await finishSet(db, setId, { status: 'ready', dropped });
  } catch (error) {
    // The reservation stays, so a failing request can't be retried without limit.
    console.error(`[draft] set ${setId} failed:`, error instanceof Error ? error.message : error);
    await finishSet(db, setId, { status: 'failed', error: DRAFT_FAILED });
  }
}
