import type { Db } from '../db.js';
import { getSection } from './sections.js';
import { proceduresFor } from './procedures.js';
import type { Basics, GuidanceCategory, SectionValues, Step, TrainState } from './types.js';

export type BrainTrain = {
  name: string;
  tone: Basics['tone'];
  length: Basics['length'];
  guidance: Array<{ id: string; category: GuidanceCategory; title: string; text: string }>; // enabled only
  escalation_guidance: string[]; // enabled only
  procedures: Array<{ id: string; title: string; when: string; steps: Step[] }>; // enabled ones for the channel
  handoff_teams?: string[]; // the account's team names Magpie may hand off to; left out where no turn is running (replay, preview)
};

export type TrainSections = Pick<SectionValues, 'basics' | 'guidance' | 'customer_data' | 'attributes' | 'escalation' | 'procedures'>;

// Reads each section once, for a caller that needs more than the brain's view (the turn pipeline).
export async function readTrainSections(db: Db, teamId: number, state: TrainState): Promise<TrainSections> {
  const [basics, guidance, customerData, attributes, escalation, procedures] = await Promise.all([
    getSection(db, teamId, state, 'basics'),
    getSection(db, teamId, state, 'guidance'),
    getSection(db, teamId, state, 'customer_data'),
    getSection(db, teamId, state, 'attributes'),
    getSection(db, teamId, state, 'escalation'),
    getSection(db, teamId, state, 'procedures'),
  ]);
  return {
    basics: basics.value,
    guidance: guidance.value,
    customer_data: customerData.value,
    attributes: attributes.value,
    escalation: escalation.value,
    procedures: procedures.value,
  };
}

export function brainTrainFrom(sections: TrainSections, teamNames?: string[], inboxId: number | null = null): BrainTrain {
  return {
    name: sections.basics.name,
    tone: sections.basics.tone,
    length: sections.basics.length,
    guidance: sections.guidance.items
      .filter(item => item.enabled)
      .map(({ id, category, title, text }) => ({ id, category, title, text })),
    escalation_guidance: sections.escalation.guidance.filter(item => item.enabled).map(item => item.text),
    procedures: proceduresFor(sections.procedures.items, inboxId).map(({ id, title, when, steps }) => ({ id, title, when, steps })),
    ...(teamNames ? { handoff_teams: teamNames } : {}),
  };
}

// The Train settings as the brain reads them on every turn: a customer's turn, a replay test or a preview.
export async function trainForBrain(db: Db, teamId: number, state: TrainState, inboxId: number | null = null): Promise<BrainTrain> {
  return brainTrainFrom(await readTrainSections(db, teamId, state), undefined, inboxId);
}
