import type { BrainClient, BrainDetectRequest } from '../brain.js';
import type { AppConversation } from '../chatwoot.js';
import type { Db } from '../db.js';
import { customerFacts, type AppContact } from './customer-data.js';
import { brainTrainFrom, readTrainSections, type BrainTrain } from './for-brain.js';
import type { TrainState } from './types.js';

// The most spam guidelines the brain's detect accepts.
export const MAX_SPAM_GUIDANCE = 20;

export type PreparedTurn = {
  train: BrainTrain;
  facts: Array<{ label: string; value: string }>;
  attributes: Record<string, string>;
  detection: { costUsd: number; error: string | null } | null; // null when no attribute is on
};

// Everything Magpie works out about a turn before the brain answers: the Train settings (read once), what the
// customer's data says, and the values of the team's attributes. A failed detection never stops the turn.
export async function prepareTurn(
  deps: { db: Db; brain: BrainClient },
  input: {
    teamId: number;
    state: TrainState;
    inboxId: number | null;
    history: BrainDetectRequest['history'];
    contact: AppContact | null;
    conversation: AppConversation;
  },
): Promise<PreparedTurn> {
  const sections = await readTrainSections(deps.db, input.teamId, input.state);
  const train = brainTrainFrom(sections);
  const facts = customerFacts(sections.customer_data.enabled, input.contact, input.conversation, sections.customer_data.labels);

  const on = sections.attributes.items.filter(item => item.enabled);
  if (on.length === 0) return { train, facts, attributes: {}, detection: null };

  try {
    const result = await deps.brain.detect({
      history: input.history,
      attributes: on.map(({ key, name, description, values }) => ({ key, name, description, values })),
      spam_guidance: sections.guidance.items.filter(item => item.enabled && item.category === 'spam').map(item => item.text).slice(0, MAX_SPAM_GUIDANCE),
    });
    return { train, facts, attributes: result.values, detection: { costUsd: Number(result.cost_usd ?? 0), error: null } };
  } catch (error) {
    return { train, facts, attributes: {}, detection: { costUsd: 0, error: (error as Error).message } };
  }
}
