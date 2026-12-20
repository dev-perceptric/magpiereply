import { describe, expect, it } from 'vitest';
import { brainTrainFrom, type TrainSections } from '../src/train/for-brain.js';
import { DEFAULTS } from '../src/train/types.js';
import { POLICY_DEFAULTS } from './helpers.js';

const sections = (): TrainSections => ({
  basics: DEFAULTS.basics,
  customer_data: DEFAULTS.customer_data,
  attributes: DEFAULTS.attributes,
  escalation: DEFAULTS.escalation,
  procedures: DEFAULTS.procedures,
  agent: DEFAULTS.agent,
  tools: DEFAULTS.tools,
  guidance: {
    items: [
      {
        ...POLICY_DEFAULTS,
        id: 'g1',
        category: 'other',
        title: 'Refunds',
        text: 'Be kind',
        enabled: true,
        when: 'customer asks for a refund',
        weight: 'high',
        priority: 7,
        labels: ['billing'],
        links: [{ kind: 'needs', target: 'g2' }],
        observation_ids: ['o1'],
        saved_reply_ids: ['s1'],
      },
      { ...POLICY_DEFAULTS, id: 'g2', category: 'other', title: 'Off', text: 'x', enabled: false },
    ],
  },
  observations: {
    items: [
      { id: 'o1', title: 'Angry', condition: 'customer is angry', enabled: true },
      { id: 'o2', title: 'Off', condition: 'x', enabled: false },
    ],
  },
  saved_replies: {
    items: [
      { id: 's1', text: 'Hello', observation_ids: ['o1'], enabled: true },
      { id: 's2', text: 'Off', observation_ids: [], enabled: false },
    ],
  },
  glossary: {
    items: [
      { id: 't1', term: 'MRR', meaning: 'Monthly revenue', synonyms: ['monthly recurring revenue'], enabled: true },
      { id: 't2', term: 'Off', meaning: 'x', synonyms: [], enabled: false },
    ],
  },
});

describe('brainTrainFrom rules', () => {
  it('keeps enabled items and the new fields, drops enabled', () => {
    const train = brainTrainFrom(sections());
    expect(train.guidance).toEqual([
      {
        id: 'g1',
        category: 'other',
        title: 'Refunds',
        text: 'Be kind',
        when: 'customer asks for a refund',
        weight: 'high',
        priority: 7,
        labels: ['billing'],
        links: [{ kind: 'needs', target: 'g2' }],
        observation_ids: ['o1'],
        saved_reply_ids: ['s1'],
        raise_effort: false,
        review_tools: false,
      },
    ]);
    expect(train.observations).toEqual([{ id: 'o1', title: 'Angry', condition: 'customer is angry' }]);
    expect(train.saved_replies).toEqual([{ id: 's1', text: 'Hello', observation_ids: ['o1'] }]);
    expect(train.glossary).toEqual([
      { id: 't1', term: 'MRR', meaning: 'Monthly revenue', synonyms: ['monthly recurring revenue'] },
    ]);
  });
});
