import type { Db } from '../db.js';
import { getSection } from './sections.js';
import { proceduresFor } from './procedures.js';
import { fieldDetailsOf, fieldDictionary } from './customer-data.js';
import type { AgentSettings, Basics, GuidanceItem, SectionValues, Step, ToolName, TrainState } from './types.js';

export type BrainTrain = {
  name: string;
  tone: Basics['tone'];
  length: Basics['length'];
  guidance: Array<Omit<GuidanceItem, 'enabled'>>; // enabled only
  observations: Array<{ id: string; title: string; condition: string }>; // enabled only
  saved_replies: Array<{ id: string; text: string; observation_ids: string[] }>; // enabled only
  glossary: Array<{ id: string; term: string; meaning: string; synonyms: string[] }>; // enabled only
  escalation_guidance: string[]; // enabled only
  procedures: Array<{ id: string; title: string; when: string; steps: Step[] }>; // enabled ones for the channel
  agent: AgentSettings;
  consequential_tools: ToolName[];
  customer_fields: Array<{ label: string; description: string }>; // what the team's enabled fields mean
  handoff_teams?: string[]; // the account's team names Magpie may hand off to; left out where no turn is running (replay, preview)
};

export type TrainSections = Pick<SectionValues, 'basics' | 'guidance' | 'customer_data' | 'attributes' | 'escalation' | 'procedures' | 'observations' | 'saved_replies' | 'glossary' | 'agent' | 'tools'>;

// Reads each section once, for a caller that needs more than the brain's view (the turn pipeline).
export async function readTrainSections(db: Db, teamId: number, state: TrainState): Promise<TrainSections> {
  const [basics, guidance, customerData, attributes, escalation, procedures, observations, savedReplies, glossary, agent, tools] = await Promise.all([
    getSection(db, teamId, state, 'basics'),
    getSection(db, teamId, state, 'guidance'),
    getSection(db, teamId, state, 'customer_data'),
    getSection(db, teamId, state, 'attributes'),
    getSection(db, teamId, state, 'escalation'),
    getSection(db, teamId, state, 'procedures'),
    getSection(db, teamId, state, 'observations'),
    getSection(db, teamId, state, 'saved_replies'),
    getSection(db, teamId, state, 'glossary'),
    getSection(db, teamId, state, 'agent'),
    getSection(db, teamId, state, 'tools'),
  ]);
  return {
    basics: basics.value,
    guidance: guidance.value,
    customer_data: customerData.value,
    attributes: attributes.value,
    escalation: escalation.value,
    procedures: procedures.value,
    observations: observations.value,
    saved_replies: savedReplies.value,
    glossary: glossary.value,
    agent: agent.value,
    tools: tools.value,
  };
}

export function brainTrainFrom(sections: TrainSections, teamNames?: string[], inboxId: number | null = null): BrainTrain {
  return {
    name: sections.basics.name,
    tone: sections.basics.tone,
    length: sections.basics.length,
    guidance: sections.guidance.items
      .filter(item => item.enabled)
      .map(({ enabled: _enabled, ...item }) => item),
    observations: sections.observations.items
      .filter(item => item.enabled)
      .map(({ id, title, condition }) => ({ id, title, condition })),
    saved_replies: sections.saved_replies.items
      .filter(item => item.enabled)
      .map(({ id, text, observation_ids }) => ({ id, text, observation_ids })),
    glossary: sections.glossary.items
      .filter(item => item.enabled)
      .map(({ id, term, meaning, synonyms }) => ({ id, term, meaning, synonyms })),
    escalation_guidance: sections.escalation.guidance.filter(item => item.enabled).map(item => item.text),
    procedures: proceduresFor(sections.procedures.items, inboxId).map(({ id, title, when, steps }) => ({ id, title, when, steps })),
    agent: sections.agent,
    consequential_tools: sections.tools.consequential,
    customer_fields: fieldDictionary(sections.customer_data.enabled, fieldDetailsOf(sections.customer_data)),
    ...(teamNames ? { handoff_teams: teamNames } : {}),
  };
}

// The Train settings as the brain reads them on every turn: a customer's turn, a replay test or a preview.
export async function trainForBrain(db: Db, teamId: number, state: TrainState, inboxId: number | null = null): Promise<BrainTrain> {
  return brainTrainFrom(await readTrainSections(db, teamId, state), undefined, inboxId);
}
