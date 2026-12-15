import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { BrainClient } from '../src/brain.js';
import type { AppConversation } from '../src/chatwoot.js';
import type { Db } from '../src/db.js';
import { prepareTurn } from '../src/train/pipeline.js';
import { publishTrain, saveSection } from '../src/train/sections.js';
import type { ConversationAttribute, GuidanceItem, SectionName, SectionValues } from '../src/train/types.js';
import { createTestTeam, freshDb } from './helpers.js';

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
const GUIDELINE: GuidanceItem = { id: 'g1', category: 'spam', title: 'Crypto', text: 'Crypto offers are spam.', enabled: true };
const CONVERSATION: AppConversation = { id: 55, meta: { sender: { id: 9, name: 'Maya' } } };
const HISTORY = [{ role: 'customer' as const, content: 'My site is down!' }];

async function saveAndPublish<S extends SectionName>(section: S, value: SectionValues[S]) {
  const saved = await saveSection(db, teamId, section, value, null);
  if (saved === 'stale') throw new Error('stale');
  await publishTrain(db, teamId);
}

function fakeBrain() {
  return { detect: vi.fn() } as unknown as BrainClient & { detect: ReturnType<typeof vi.fn> };
}

const input = () => ({ teamId, state: 'live' as const, inboxId: 3, history: HISTORY, contact: { id: 9, name: 'Maya' }, conversation: CONVERSATION });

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
    const prepared = await prepareTurn({ db, brain }, input());
    expect(brain.detect).not.toHaveBeenCalled();
    expect(prepared.detection).toBeNull();
    expect(prepared.attributes).toEqual({});
    expect(prepared.train.name).toBe('Magpie');
  });

  it('skips detection when every attribute is switched off', async () => {
    await saveAndPublish('attributes', { items: [{ ...URGENCY, enabled: false }] });
    const brain = fakeBrain();
    const prepared = await prepareTurn({ db, brain }, input());
    expect(brain.detect).not.toHaveBeenCalled();
    expect(prepared.detection).toBeNull();
  });

  it('sends live attributes and spam guidance to detect', async () => {
    await saveAndPublish('attributes', { items: [URGENCY] });
    await saveAndPublish('guidance', { items: [GUIDELINE, { ...GUIDELINE, id: 'g2', text: 'Off', enabled: false }, { ...GUIDELINE, id: 'g3', category: 'other', text: 'Be kind' }] });
    const brain = fakeBrain();
    brain.detect.mockResolvedValue({ values: { urgency: 'High' }, cost_usd: '0.0002' });
    const prepared = await prepareTurn({ db, brain }, input());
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
    await prepareTurn({ db, brain }, input());
    const sent = brain.detect.mock.calls[0]![0].spam_guidance;
    expect(sent).toHaveLength(20);
    expect(sent[0]).toBe('Spam 0');
  });

  it('builds the customer facts from the live customer data', async () => {
    await saveAndPublish('customer_data', { enabled: ['name', 'email'], labels: {} });
    const prepared = await prepareTurn({ db, brain: fakeBrain() }, input());
    expect(prepared.facts).toEqual([{ label: 'Name', value: 'Maya' }]);
  });

  it('a failed detection gives no attributes and keeps the error', async () => {
    await saveAndPublish('attributes', { items: [URGENCY] });
    const brain = fakeBrain();
    brain.detect.mockRejectedValue(new Error('timeout'));
    const prepared = await prepareTurn({ db, brain }, input());
    expect(prepared.attributes).toEqual({});
    expect(prepared.detection).toEqual({ costUsd: 0, error: 'timeout' });
  });
});
