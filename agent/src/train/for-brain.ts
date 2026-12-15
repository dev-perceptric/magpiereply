import type { Db } from '../db.js';
import { getSection } from './sections.js';
import type { Basics, GuidanceCategory, TrainState } from './types.js';

export type BrainTrain = {
  name: string;
  tone: Basics['tone'];
  length: Basics['length'];
  guidance: Array<{ category: GuidanceCategory; title: string; text: string }>; // enabled only
  escalation_guidance: string[]; // enabled only
};

// The Train settings as the brain reads them on every turn: a customer's turn, a replay test or a preview.
export async function trainForBrain(
  db: Db,
  teamId: number,
  state: TrainState
): Promise<BrainTrain> {
  const [basics, guidance, escalation] = await Promise.all([
    getSection(db, teamId, state, 'basics'),
    getSection(db, teamId, state, 'guidance'),
    getSection(db, teamId, state, 'escalation'),
  ]);
  return {
    name: basics.value.name,
    tone: basics.value.tone,
    length: basics.value.length,
    guidance: guidance.value.items
      .filter(item => item.enabled)
      .map(({ category, title, text }) => ({ category, title, text })),
    escalation_guidance: escalation.value.guidance
      .filter(item => item.enabled)
      .map(item => item.text),
  };
}
