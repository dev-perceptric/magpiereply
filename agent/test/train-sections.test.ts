import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import type { Db } from '../src/db.js';
import { publishTrain } from '../src/train/releases.js';
import { trainForBrain } from '../src/train/for-brain.js';
import { parseSection } from '../src/train/schemas.js';
import {
  getSection,
  saveSection,
  sectionPair,
  unpublishedSections,
} from '../src/train/sections.js';
import type { GuidanceItem, Procedure } from '../src/train/types.js';
import { POLICY_DEFAULTS, createTestTeam, freshDb } from './helpers.js';

let db: Db;
let team: { teamId: number };

const GUIDELINE: GuidanceItem = {
  id: 'g1',
  category: 'communication_style',
  title: 'Say sorry once',
  text: 'Apologize at most once per chat.',
  ...POLICY_DEFAULTS,
  enabled: true,
};
const PROCEDURE: Procedure = {
  id: 'p1',
  title: 'Refund',
  when: 'The customer asks for a refund',
  steps: [{ id: 's1', kind: 'instruction', text: 'Ask for the order number' }],
  enabled: true,
  inbox_ids: 'all',
};

beforeEach(async () => {
  db ??= await freshDb();
  await db.query('truncate agent.teams restart identity cascade');
  team = await createTestTeam(db);
});

afterAll(async () => {
  await db?.end();
});

describe('train sections', () => {
  it('reads defaults before anything is saved', async () => {
    expect(await getSection(db, team.teamId, 'draft', 'basics')).toEqual({
      value: { name: 'Magpie', tone: 'neutral', length: 'standard' },
      updatedAt: null,
    });
  });

  it('saveSection answers stale when another admin saved first', async () => {
    const first = await saveSection(
      db,
      team.teamId,
      'basics',
      { name: 'Pip', tone: 'warm', length: 'short' },
      null
    );
    if (first === 'stale') throw new Error('first save was stale');
    await saveSection(
      db,
      team.teamId,
      'basics',
      { name: 'Pip 2', tone: 'warm', length: 'short' },
      first.updatedAt
    );
    expect(
      await saveSection(
        db,
        team.teamId,
        'basics',
        { name: 'Lost', tone: 'formal', length: 'long' },
        first.updatedAt
      )
    ).toBe('stale');
    expect(
      (await getSection(db, team.teamId, 'draft', 'basics')).value.name
    ).toBe('Pip 2');
  });

  it('saveSection answers stale for a second first save', async () => {
    await saveSection(
      db,
      team.teamId,
      'basics',
      { name: 'Pip', tone: 'warm', length: 'short' },
      null
    );
    expect(
      await saveSection(
        db,
        team.teamId,
        'basics',
        { name: 'Late', tone: 'warm', length: 'short' },
        null
      )
    ).toBe('stale');
  });

  it('publishTrain copies every changed draft section and reports which', async () => {
    await saveSection(
      db,
      team.teamId,
      'basics',
      { name: 'Pip', tone: 'warm', length: 'short' },
      null
    );
    await saveSection(
      db,
      team.teamId,
      'guidance',
      { items: [GUIDELINE] },
      null
    );
    expect(await unpublishedSections(db, team.teamId)).toEqual([
      'basics',
      'guidance',
    ]);
    expect((await publishTrain(db, team.teamId, { note: '', by: null })).sections).toEqual(['basics', 'guidance']);
    expect(await unpublishedSections(db, team.teamId)).toEqual([]);
    expect(
      (await getSection(db, team.teamId, 'live', 'guidance')).value.items
    ).toEqual([GUIDELINE]);
    expect((await publishTrain(db, team.teamId, { note: '', by: null })).sections).toEqual([]);
  });

  it('sectionPair says whether the draft differs from live', async () => {
    await saveSection(
      db,
      team.teamId,
      'guidance',
      { items: [GUIDELINE] },
      null
    );
    expect((await sectionPair(db, team.teamId, 'guidance')).unpublished).toBe(
      true
    );
    await publishTrain(db, team.teamId, { note: '', by: null });
    expect((await sectionPair(db, team.teamId, 'guidance')).unpublished).toBe(
      false
    );
  });

  it('trainForBrain sends only enabled guidance', async () => {
    await saveSection(
      db,
      team.teamId,
      'guidance',
      { items: [GUIDELINE, { ...GUIDELINE, id: 'off', enabled: false }] },
      null
    );
    expect((await trainForBrain(db, team.teamId, 'draft')).guidance).toEqual([
      {
        id: GUIDELINE.id,
        category: GUIDELINE.category,
        title: GUIDELINE.title,
        text: GUIDELINE.text,
        ...POLICY_DEFAULTS,
      },
    ]);
    expect((await trainForBrain(db, team.teamId, 'live')).guidance).toEqual([]);
  });
});

describe('parseSection', () => {
  it('refuses a 41st guideline with a sentence', () => {
    const items = Array.from({ length: 41 }, (_, i) => ({
      ...GUIDELINE,
      id: `g${i}`,
    }));
    expect(parseSection('guidance', { items })).toEqual({
      ok: false,
      error: 'Guidance can hold 40 guidelines at most.',
    });
  });

  it('refuses guidance longer than 8,000 characters in total', () => {
    const items = Array.from({ length: 9 }, (_, i) => ({
      ...GUIDELINE,
      id: `g${i}`,
      text: 'a'.repeat(1000),
    }));
    expect(parseSection('guidance', { items })).toMatchObject({
      ok: false,
      error: 'Guidance can hold 8,000 characters in all.',
    });
  });

  it('refuses a name over 40 characters', () => {
    expect(
      parseSection('basics', {
        name: 'a'.repeat(41),
        tone: 'warm',
        length: 'short',
      })
    ).toEqual({
      ok: false,
      error: 'The name can be 40 characters at most.',
    });
  });

  it('refuses then-steps outside a condition step', () => {
    const steps = [
      { id: 's1', kind: 'instruction', text: 'Ask for the order', then: [] },
    ];
    expect(
      parseSection('procedures', { items: [{ ...PROCEDURE, steps }] }).ok
    ).toBe(false);
  });

  it('allows one level of branches and refuses a second', () => {
    const inner = {
      id: 'c2',
      kind: 'condition',
      text: 'If paid',
      then: [{ id: 'x', kind: 'end', text: '' }],
    };
    const ok = [
      {
        id: 'c1',
        kind: 'condition',
        text: 'If late',
        then: [{ id: 'a', kind: 'end', text: '' }],
        otherwise: [],
      },
    ];
    const deep = [
      { id: 'c1', kind: 'condition', text: 'If late', then: [inner] },
    ];
    expect(
      parseSection('procedures', { items: [{ ...PROCEDURE, steps: ok }] }).ok
    ).toBe(true);
    expect(
      parseSection('procedures', { items: [{ ...PROCEDURE, steps: deep }] }).ok
    ).toBe(false);
  });

  it('limits a step tool to the connected apps the brain accepts', () => {
    const steps = (tool: string) => [
      { id: 's1', kind: 'tool', text: 'Look it up', tool },
    ];
    expect(
      parseSection('procedures', {
        items: [{ ...PROCEDURE, steps: steps('shopify') }],
      }).ok
    ).toBe(true);
    expect(
      parseSection('procedures', {
        items: [{ ...PROCEDURE, steps: steps('zendesk') }],
      }).ok
    ).toBe(false);
  });

  it('refuses a rule with 6 conditions and one with none', () => {
    const condition = { field: 'channel', op: 'is', value: 'Email' };
    const rule = (conditions: unknown[]) => ({
      rules: [
        {
          id: 'r1',
          name: 'Rule',
          enabled: true,
          conditions,
          action: { kind: 'stay_silent' },
        },
      ],
      guidance: [],
    });
    expect(parseSection('escalation', rule(Array(6).fill(condition)))).toEqual({
      ok: false,
      error: 'A rule can have 5 conditions at most.',
    });
    expect(parseSection('escalation', rule([])).ok).toBe(false);
    expect(parseSection('escalation', rule([condition])).ok).toBe(true);
  });

  it('accepts a condition on a custom field with a non-ASCII key and refuses a space', () => {
    const on = (field: string) => ({
      rules: [
        {
          id: 'r1',
          name: 'Rule',
          enabled: true,
          conditions: [{ field, op: 'is', value: 'x' }],
          action: { kind: 'stay_silent' },
        },
      ],
      guidance: [],
    });
    expect(parseSection('escalation', on('customer:custom:país')).ok).toBe(true);
    expect(parseSection('escalation', on('customer:bad key')).ok).toBe(false);
  });

  it('checks attribute keys, value counts and repeated names', () => {
    const attribute = (over: Record<string, unknown>) => ({
      items: [
        {
          key: 'urgency',
          name: 'Urgency',
          description: '',
          purpose: 'routing',
          enabled: true,
          values: [
            { name: 'Low', description: '' },
            { name: 'High', description: '' },
          ],
          ...over,
        },
      ],
    });
    expect(parseSection('attributes', attribute({})).ok).toBe(true);
    expect(parseSection('attributes', attribute({ key: 'Urgency' })).ok).toBe(
      false
    );
    expect(
      parseSection(
        'attributes',
        attribute({ values: [{ name: 'Low', description: '' }] })
      ).ok
    ).toBe(false);
    expect(
      parseSection(
        'attributes',
        attribute({
          values: [
            { name: 'Low', description: '' },
            { name: 'low', description: '' },
          ],
        })
      ).ok
    ).toBe(false);
  });

  it('refuses repeated ids in a list', () => {
    expect(parseSection('guidance', { items: [GUIDELINE, GUIDELINE] }).ok).toBe(
      false
    );
  });

  it('gives an empty value its own sentence', () => {
    expect(parseSection('basics', { name: '', tone: 'neutral', length: 'standard' })).toEqual({
      ok: false,
      error: "The name can't be empty.",
    });
    expect(parseSection('guidance', { items: [{ ...GUIDELINE, text: '   ' }] })).toEqual({
      ok: false,
      error: "A guideline can't be empty.",
    });
  });

  it('refuses repeated step ids inside a branch', () => {
    const step = (id: string) => ({ id, kind: 'end', text: '' });
    const steps = [{ id: 'c1', kind: 'condition', text: 'If late', then: [step('a'), step('a')] }];
    expect(parseSection('procedures', { items: [{ ...PROCEDURE, steps }] })).toEqual({ ok: false, error: 'Two steps share an id.' });
    const other = [{ id: 'c1', kind: 'condition', text: 'If late', otherwise: [step('a'), step('a')] }];
    expect(parseSection('procedures', { items: [{ ...PROCEDURE, steps: other }] }).ok).toBe(false);
  });
});
