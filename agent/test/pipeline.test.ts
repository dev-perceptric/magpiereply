import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { BrainClient } from '../src/brain.js';
import type { AppClient, AppConversation } from '../src/chatwoot.js';
import type { Db } from '../src/db.js';
import { prepareTurn } from '../src/train/pipeline.js';
import { saveSection } from '../src/train/sections.js';
import { publishTrain } from '../src/train/releases.js';
import type { ConversationAttribute, GuidanceItem, SectionName, SectionValues } from '../src/train/types.js';
import { POLICY_DEFAULTS, createTestTeam, freshDb } from './helpers.js';

let db: Db;
let teamId: number;

const URGENCY: ConversationAttribute = {
  key: 'urgency',
  name: 'Urgency',
  description: 'How soon the customer needs help',
  purpose: 'routing',
  values: [
    { name: 'Low', description: 'Can wait' },
    { name: 'High', description: 'Needs help now' },
  ],
  enabled: true,
};
const GUIDELINE: GuidanceItem = { id: 'g1', category: 'spam', title: 'Crypto', text: 'Crypto offers are spam.', enabled: true, ...POLICY_DEFAULTS };
const CONVERSATION: AppConversation = { id: 55, meta: { sender: { id: 9, name: 'Maya' } } };
const HISTORY = [{ role: 'customer' as const, content: 'My site is down!' }];

async function saveAndPublish<S extends SectionName>(section: S, value: SectionValues[S]) {
  const saved = await saveSection(db, teamId, section, value, null);
  if (saved === 'stale') throw new Error('stale');
  await publishTrain(db, teamId, { note: '', by: null });
}

function fakeBrain() {
  return { detect: vi.fn() } as unknown as BrainClient & { detect: ReturnType<typeof vi.fn> };
}

const app = { listTeams: vi.fn().mockResolvedValue([{ id: 3, name: 'Billing' }]), getCompany: vi.fn() } as unknown as Pick<AppClient, 'listTeams' | 'getCompany'>;

const input = () => ({ teamId, accountId: 1, state: 'live' as const, inboxId: 3, history: HISTORY, contact: { id: 9, name: 'Maya' }, conversation: CONVERSATION });

beforeEach(async () => {
  db ??= await freshDb();
  await db.query('truncate agent.teams restart identity cascade');
  teamId = (await createTestTeam(db)).teamId;
});

afterAll(async () => {
  await db?.end();
});

describe('prepareTurn', () => {
  it('skips detection when no attribute is on', async () => {
    const brain = fakeBrain();
    const prepared = await prepareTurn({ db, brain, app }, input());
    expect(brain.detect).not.toHaveBeenCalled();
    expect(prepared.detection).toBeNull();
    expect(prepared.attributes).toEqual({});
    expect(prepared.train.name).toBe('Magpie');
  });

  it('skips detection when every attribute is switched off', async () => {
    await saveAndPublish('attributes', { items: [{ ...URGENCY, enabled: false }] });
    const brain = fakeBrain();
    const prepared = await prepareTurn({ db, brain, app }, input());
    expect(brain.detect).not.toHaveBeenCalled();
    expect(prepared.detection).toBeNull();
  });

  it('sends live attributes and spam guidance to detect', async () => {
    await saveAndPublish('attributes', { items: [URGENCY] });
    await saveAndPublish('guidance', { items: [GUIDELINE, { ...GUIDELINE, id: 'g2', text: 'Off', enabled: false }, { ...GUIDELINE, id: 'g3', category: 'other', text: 'Be kind' }] });
    const brain = fakeBrain();
    brain.detect.mockResolvedValue({ values: { urgency: 'High' }, cost_usd: '0.0002' });
    const prepared = await prepareTurn({ db, brain, app }, input());
    expect(brain.detect.mock.calls[0]![0]).toEqual({
      history: HISTORY,
      attributes: [{ key: 'urgency', name: 'Urgency', description: URGENCY.description, values: URGENCY.values }],
      spam_guidance: ['Crypto offers are spam.'],
    });
    expect(prepared.attributes).toEqual({ urgency: 'High' });
    expect(prepared.detection).toEqual({ costUsd: 0.0002, error: null });
  });

  it('sends at most 20 spam guidelines, the most the brain accepts', async () => {
    const items = Array.from({ length: 25 }, (_, n) => ({ ...GUIDELINE, id: `g${n}`, text: `Spam ${n}` }));
    await saveAndPublish('attributes', { items: [URGENCY] });
    await saveAndPublish('guidance', { items });
    const brain = fakeBrain();
    brain.detect.mockResolvedValue({ values: {}, cost_usd: '0' });
    await prepareTurn({ db, brain, app }, input());
    const sent = brain.detect.mock.calls[0]![0].spam_guidance;
    expect(sent).toHaveLength(20);
    expect(sent[0]).toBe('Spam 0');
  });

  it('builds the customer facts from the live customer data', async () => {
    await saveAndPublish('customer_data', { enabled: ['name', 'email'], labels: {}, fields: {} });
    const prepared = await prepareTurn({ db, brain: fakeBrain(), app }, input());
    expect(prepared.facts).toEqual([{ label: 'Name', value: 'Maya' }]);
  });

  it('a failed detection gives no attributes and keeps the error', async () => {
    await saveAndPublish('attributes', { items: [URGENCY] });
    const brain = fakeBrain();
    brain.detect.mockRejectedValue(new Error('timeout'));
    const prepared = await prepareTurn({ db, brain, app }, input());
    expect(prepared.attributes).toEqual({});
    expect(prepared.detection).toEqual({ costUsd: 0, error: 'timeout' });
  });

  it('a failed detection hands off nothing: a rule on an attribute is skipped, not matched', async () => {
    await saveAndPublish('attributes', { items: [{ ...URGENCY, key: 'sentiment', name: 'Sentiment' }] });
    await saveAndPublish('escalation', {
      rules: [
        {
          id: 'r1',
          name: 'unhappy',
          enabled: true,
          conditions: [{ field: 'attribute:sentiment', op: 'is_not', value: 'Positive' }],
          action: { kind: 'stay_silent' },
        },
      ],
      guidance: [],
    });
    const brain = fakeBrain();
    brain.detect.mockRejectedValue(new Error('timeout'));
    const prepared = await prepareTurn({ db, brain, app }, input());
    expect(prepared.rule).toBeNull();
    expect(prepared.skipped).toEqual([{ id: 'r1', name: 'unhappy', unknownFields: ['attribute:sentiment'] }]);
  });

  it('a detection that finds no value still lets an is-not rule match', async () => {
    await saveAndPublish('attributes', { items: [{ ...URGENCY, key: 'sentiment', name: 'Sentiment' }] });
    await saveAndPublish('escalation', {
      rules: [
        {
          id: 'r1',
          name: 'unhappy',
          enabled: true,
          conditions: [{ field: 'attribute:sentiment', op: 'is_not', value: 'Positive' }],
          action: { kind: 'stay_silent' },
        },
      ],
      guidance: [],
    });
    const brain = fakeBrain();
    brain.detect.mockResolvedValue({ values: {}, cost_usd: '0' });
    const prepared = await prepareTurn({ db, brain, app }, input());
    expect(prepared.rule?.id).toBe('r1');
    expect(prepared.skipped).toEqual([]);
  });

  it('matches a rule on a detected attribute, with the attribute name in the reason', async () => {
    await saveAndPublish('attributes', { items: [URGENCY] });
    await saveAndPublish('escalation', {
      rules: [{ id: 'r1', name: 'urgent', enabled: true, conditions: [{ field: 'attribute:urgency', op: 'is', value: 'High' }], action: { kind: 'stay_silent' } }],
      guidance: [],
    });
    const brain = fakeBrain();
    brain.detect.mockResolvedValue({ values: { urgency: 'High' }, cost_usd: '0' });
    const prepared = await prepareTurn({ db, brain, app }, input());
    expect(prepared.rule).toEqual({ id: 'r1', name: 'urgent', action: { kind: 'stay_silent' }, because: 'Urgency is High' });
    expect(prepared.teams).toEqual([{ id: 3, name: 'Billing' }]);
    expect(prepared.train.handoff_teams).toEqual(['Billing']);
  });

  it('matches customer data and channel, and reports rules on fields that are gone', async () => {
    await saveAndPublish('customer_data', { enabled: ['city'], labels: {}, fields: {} });
    await saveAndPublish('escalation', {
      rules: [
        { id: 'a', name: 'gone', enabled: true, conditions: [{ field: 'customer:country', op: 'is', value: 'US' }], action: { kind: 'stay_silent' } },
        { id: 'b', name: 'paris', enabled: true, conditions: [{ field: 'customer:city', op: 'is', value: 'Paris' }, { field: 'channel', op: 'is', value: 'Channel::Email' }], action: { kind: 'stay_silent' } },
      ],
      guidance: [],
    });
    const conversation = { ...CONVERSATION, meta: { ...CONVERSATION.meta, channel: 'Channel::Email' } };
    const contact = { id: 9, additional_attributes: { city: 'Paris' } };
    const prepared = await prepareTurn({ db, brain: fakeBrain(), app }, { ...input(), conversation, contact });
    expect(prepared.skipped).toEqual([{ id: 'a', name: 'gone', unknownFields: ['customer:country'] }]);
    expect(prepared.rule?.because).toBe('City is Paris and Channel is Email');
  });

  it('sends at most 50 team names, the most the brain accepts', async () => {
    const many = Array.from({ length: 60 }, (_, n) => ({ id: n + 1, name: `Team ${n}` }));
    const big = { listTeams: vi.fn().mockResolvedValue(many), getCompany: vi.fn() } as unknown as Pick<AppClient, 'listTeams' | 'getCompany'>;
    const prepared = await prepareTurn({ db, brain: fakeBrain(), app: big }, input());
    expect(prepared.train.handoff_teams).toHaveLength(50);
    expect(prepared.teams).toHaveLength(60);
  });
});
