import { describe, it, expect } from 'vitest';
import { brainTrainFrom, type TrainSections } from '../src/train/for-brain.js';
import { DEFAULTS } from '../src/train/types.js';
import { POLICY_DEFAULTS } from './helpers.js';

describe('brainTrainFrom agent and tools', () => {
  it('sends agent settings, checked tools and guidance switches', () => {
    const sections = {
      basics: DEFAULTS.basics,
      guidance: {
        items: [{ ...POLICY_DEFAULTS, id: 'g1', category: 'other', title: 't', text: 'a', enabled: true, raise_effort: true }],
      },
      customer_data: DEFAULTS.customer_data,
      attributes: DEFAULTS.attributes,
      escalation: DEFAULTS.escalation,
      procedures: DEFAULTS.procedures,
      observations: DEFAULTS.observations,
      saved_replies: DEFAULTS.saved_replies,
      glossary: DEFAULTS.glossary,
      agent: { ...DEFAULTS.agent, effort: 'high' },
      tools: { consequential: ['shopify_orders'] },
    } satisfies TrainSections;
    const out = brainTrainFrom(sections);
    expect(out.agent).toEqual(sections.agent);
    expect(out.consequential_tools).toEqual(['shopify_orders']);
    expect(out.guidance[0]!.raise_effort).toBe(true);
  });
});
