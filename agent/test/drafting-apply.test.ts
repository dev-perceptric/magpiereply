import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import type { Db } from '../src/db.js';
import { ALREADY_HANDLED, CHANGED_SINCE, dropChange, dropSet, EDIT_MISMATCH, keepChange, keepSet, sameValue } from '../src/drafting/apply.js';
import { createSet, getSet, saveProposals } from '../src/drafting/store.js';
import type { ChangeSource, Origin, ProposedChange } from '../src/drafting/types.js';
import { listQuestions } from '../src/questions.js';
import { MAX_GUIDANCE_TOTAL } from '../src/train/schemas.js';
import { getSection, saveSection } from '../src/train/sections.js';
import { createTestTeam, freshDb, POLICY_DEFAULTS } from './helpers.js';

let db: Db;
let teamId: number;

const SOURCE: ChangeSource = { kind: 'request', title: 'Ask AI', url: null, conversation_id: null, turn_id: null };
const POLICY = { id: 'p1', category: 'other' as const, title: 'Refund window', text: 'Refunds within 30 days.', enabled: true, ...POLICY_DEFAULTS };
const OBSERVATION = { id: 'o1', title: 'Angry customer', condition: 'The customer is upset.', enabled: true };
const NOT_FOUND = { status: 404, error: 'not found' };
const MISMATCH = { status: 422, error: EDIT_MISMATCH };
const MOVED_ON = { status: 409, error: CHANGED_SINCE };
const HANDLED = { status: 409, error: ALREADY_HANDLED };
const UNKNOWN_CHANGE = 999;
const POLICY_LIMIT = 1000;
const LONG_POLICIES = 7;
const LOOP_SENTENCE = '"Only when" links go in a circle, so none of those policies could apply.';

const change = (overrides: Partial<ProposedChange>): ProposedChange => ({
  section: 'guidance',
  op: 'add',
  item_id: null,
  value: { category: 'other', title: 'Shipping', text: 'We ship in 2 days.' },
  reason: 'Asked for it.',
  sources: [SOURCE],
  conflicts_with: [],
  ...overrides,
});

// Saves the proposals as one set and answers the set and its change ids, in order.
async function propose(proposals: ProposedChange[], origin: Origin = 'ask', team = teamId) {
  const setId = (await createSet(db, team, { origin, by: 'Ada' })) as number;
  const { saved } = await saveProposals(db, team, setId, origin, proposals);
  expect(saved).toBe(proposals.length);
  const changes = (await getSet(db, team, setId))!.changes;
  return { setId, ids: changes.map(item => item.id), changes };
}

const draftOf = async <S extends 'guidance' | 'observations' | 'agent' | 'basics'>(section: S) =>
  (await getSection(db, teamId, 'draft', section)).value;
const statusOf = async (setId: number) => (await getSet(db, teamId, setId))!.changes.map(item => item.status);

beforeEach(async () => {
  db ??= await freshDb();
  await db.query('truncate agent.teams restart identity cascade');
  ({ teamId } = await createTestTeam(db));
  await saveSection(db, teamId, 'guidance', { items: [POLICY] }, null);
  await saveSection(db, teamId, 'observations', { items: [OBSERVATION] }, null);
});

afterAll(async () => {
  await db?.end();
});

describe('sameValue', () => {
  it('ignores key order at every depth', () => {
    expect(sameValue({ a: 'x', b: { c: ['x', { d: 'y', e: 'z' }] } }, { b: { c: ['x', { e: 'z', d: 'y' }] }, a: 'x' })).toBe(true);
    expect(sameValue({ a: ['x', 'y'] }, { a: ['y', 'x'] })).toBe(false);
    expect(sameValue({ a: 'x' }, { a: 'x', b: 'y' })).toBe(false);
  });
});

describe('keepChange', () => {
  it('keeps an added policy into the draft and leaves live alone', async () => {
    const { setId, ids, changes } = await propose([change({})]);
    expect(await keepChange(db, teamId, ids[0]!, { by: 'Ada', section: 'guidance' })).toBe('kept');
    const items = (await draftOf('guidance')).items;
    expect(items.map(item => item.title)).toEqual(['Refund window', 'Shipping']);
    expect(items[1]!.id).toBe(changes[0]!.item_id);
    expect((await getSection(db, teamId, 'live', 'guidance')).value.items).toEqual([]);
    const kept = (await getSet(db, teamId, setId))!.changes[0]!;
    expect(kept).toMatchObject({ status: 'kept', decided_by: 'Ada' });
    expect(kept.decided_at).not.toBeNull();
  });

  it('keeps an edited value', async () => {
    const { setId, ids, changes } = await propose([change({})]);
    const edit = { category: 'other', title: 'Shipping', text: 'We ship in 3 days.', enabled: false, id: 'someone-else' };
    expect(await keepChange(db, teamId, ids[0]!, { by: 'Ada', section: 'guidance', value: edit })).toBe('kept');
    const added = (await draftOf('guidance')).items[1]!;
    expect(added).toMatchObject({ id: changes[0]!.item_id, text: 'We ship in 3 days.', enabled: false });
    expect((await getSet(db, teamId, setId))!.changes[0]!.value).toMatchObject({ text: 'We ship in 3 days.' });
  });

  it('refuses an edit that breaks the item schema', async () => {
    const { ids } = await propose([change({})]);
    const edit = { category: 'other', title: 'Shipping', text: 'x'.repeat(POLICY_LIMIT + 1), enabled: true };
    expect(await keepChange(db, teamId, ids[0]!, { by: 'Ada', section: 'guidance', value: edit })).toEqual({
      ...MISMATCH,
      error: 'A policy can be 1,000 characters at most.',
    });
    expect((await draftOf('guidance')).items).toHaveLength(1);
  });

  it('refuses an edit sent for another section', async () => {
    const { setId, ids } = await propose([change({})]);
    expect(await keepChange(db, teamId, ids[0]!, { by: 'Ada', section: 'observations' })).toEqual(MISMATCH);
    expect(await statusOf(setId)).toEqual(['pending']);
  });

  it('keeps a remove', async () => {
    const { ids } = await propose([change({ section: 'observations', op: 'remove', item_id: 'o1', value: null })]);
    expect(await keepChange(db, teamId, ids[0]!, { by: 'Ada', section: 'observations' })).toBe('kept');
    expect((await draftOf('observations')).items).toEqual([]);
  });

  it('keeps a policy update whose before came back in another key order', async () => {
    const { setId, ids } = await propose([change({ op: 'update', item_id: 'p1', value: { text: 'Refunds within 60 days.' } })]);
    // Store `before` with its keys reversed, as jsonb or another writer might hand it back.
    const reversed = Object.fromEntries(Object.entries(POLICY).reverse());
    await db.query('update agent.changes set before = $2::jsonb where id = $1', [ids[0], JSON.stringify(reversed)]);
    const stored = (await getSet(db, teamId, setId))!.changes[0]!.before;
    const draftItem = (await draftOf('guidance')).items[0];
    expect(JSON.stringify(stored)).not.toBe(JSON.stringify(draftItem));
    expect(await keepChange(db, teamId, ids[0]!, { by: 'Ada', section: 'guidance' })).toBe('kept');
    expect((await draftOf('guidance')).items[0]!.text).toBe('Refunds within 60 days.');
  });

  it('refuses to keep a change whose item moved on', async () => {
    const { setId, ids } = await propose([change({ op: 'update', item_id: 'p1', value: { text: 'Refunds within 60 days.' } })]);
    const draft = await getSection(db, teamId, 'draft', 'guidance');
    await saveSection(db, teamId, 'guidance', { items: [{ ...POLICY, text: 'Refunds within 14 days.' }] }, draft.updatedAt);
    expect(await keepChange(db, teamId, ids[0]!, { by: 'Ada', section: 'guidance' })).toEqual(MOVED_ON);
    expect((await draftOf('guidance')).items[0]!.text).toBe('Refunds within 14 days.');
    expect(await statusOf(setId)).toEqual(['pending']);
  });

  it('refuses a keep that would make a needs loop', async () => {
    const second = { ...POLICY, id: 'p2', title: 'Store credit', links: [{ kind: 'needs' as const, target: 'p1' }] };
    const draft = await getSection(db, teamId, 'draft', 'guidance');
    await saveSection(db, teamId, 'guidance', { items: [POLICY, second] }, draft.updatedAt);
    const { ids } = await propose([change({ op: 'update', item_id: 'p1', value: { links: [{ kind: 'needs', target: 'p2' }] } })]);
    expect(await keepChange(db, teamId, ids[0]!, { by: 'Ada', section: 'guidance' })).toEqual({ ...MISMATCH, error: LOOP_SENTENCE });
    expect((await draftOf('guidance')).items[0]!.links).toEqual([]);
  });

  it('merges an agent update onto the draft', async () => {
    const agent = await getSection(db, teamId, 'draft', 'agent');
    await saveSection(db, teamId, 'agent', { ...agent.value, effort: 'high', company_summary: 'We sell socks.' }, agent.updatedAt);
    const { ids } = await propose([change({ section: 'agent', op: 'update', value: { persona: 'Warm and brief.' } })], 'draft');
    expect(await keepChange(db, teamId, ids[0]!, { by: 'Ada', section: 'agent' })).toBe('kept');
    expect(await draftOf('agent')).toMatchObject({ persona: 'Warm and brief.', company_summary: 'We sell socks.', effort: 'high' });
  });

  it('refuses an agent edit that reaches past the fields the change sets', async () => {
    const { ids } = await propose([change({ section: 'agent', op: 'update', value: { persona: 'Warm and brief.' } })], 'draft');
    const edit = { persona: 'Warm.', effort: 'high' };
    expect(await keepChange(db, teamId, ids[0]!, { by: 'Ada', section: 'agent', value: edit })).toEqual(MISMATCH);
  });

  it('adds a test question', async () => {
    const { ids } = await propose([change({ section: 'tests', value: { question: 'Do you ship to Canada?', expected: 'Yes, in 5 days.' } })]);
    const edit = { question: 'Do you ship to Canada?', expected: 'Yes, in 5 to 7 days.' };
    expect(await keepChange(db, teamId, ids[0]!, { by: 'Ada', section: 'tests', value: edit })).toBe('kept');
    expect((await listQuestions(db, teamId)).map(item => [item.question, item.expected])).toEqual([['Do you ship to Canada?', 'Yes, in 5 to 7 days.']]);
  });

  it('refuses to handle a change twice', async () => {
    const { setId, ids } = await propose([change({}), change({ section: 'glossary', value: { term: 'SKU', meaning: 'A product code.' } })]);
    expect(await keepChange(db, teamId, ids[0]!, { by: 'Ada', section: 'guidance' })).toBe('kept');
    expect(await keepChange(db, teamId, ids[0]!, { by: 'Ada', section: 'guidance' })).toEqual(HANDLED);
    expect(await dropChange(db, teamId, ids[0]!, 'Ada')).toBe(false);
    expect(await dropChange(db, teamId, ids[1]!, 'Ada')).toBe(true);
    expect(await keepChange(db, teamId, ids[1]!, { by: 'Ada', section: 'glossary' })).toEqual(HANDLED);
    expect((await draftOf('guidance')).items.map(item => item.title)).toEqual(['Refund window', 'Shipping']);
    expect(await statusOf(setId)).toEqual(['kept', 'dropped']);
    expect(await keepSet(db, teamId, setId, 'Ada')).toEqual({ kept: 0, failed: [] });
  });

  it('answers 404 for a change it does not know', async () => {
    expect(await keepChange(db, teamId, UNKNOWN_CHANGE, { by: 'Ada', section: 'guidance' })).toEqual(NOT_FOUND);
  });
});

describe('dropChange', () => {
  it('drops a change', async () => {
    const { setId, ids } = await propose([change({})]);
    expect(await dropChange(db, teamId, ids[0]!, 'Ada')).toBe(true);
    const dropped = (await getSet(db, teamId, setId))!.changes[0]!;
    expect(dropped).toMatchObject({ status: 'dropped', decided_by: 'Ada' });
    expect((await draftOf('guidance')).items).toHaveLength(1);
  });
});

describe('keepSet and dropSet', () => {
  it('adds a test question and marks its change kept', async () => {
    const question = { question: 'Do you ship to Canada?', expected: 'Yes, in 5 days.' };
    const { setId } = await propose([change({ section: 'tests', value: question }), change({})]);
    expect(await keepSet(db, teamId, setId, 'Ada')).toEqual({ kept: 2, failed: [] });
    expect((await listQuestions(db, teamId)).map(item => ({ question: item.question, expected: item.expected }))).toEqual([question]);
    expect(await statusOf(setId)).toEqual(['kept', 'kept']);
  });

  it('keeps a whole set with one save per section and reports failures', async () => {
    // Seven long policies leave room for 977 more characters of policy text: the short ones fit, the long one doesn't.
    const long = Array.from({ length: LONG_POLICIES }, (_, index) => ({ ...POLICY, id: `long${index}`, title: `Long ${index}`, text: 'x'.repeat(POLICY_LIMIT) }));
    const room = MAX_GUIDANCE_TOTAL - LONG_POLICIES * POLICY_LIMIT - POLICY.text.length;
    const half = Math.floor(room / 2);
    const draft = await getSection(db, teamId, 'draft', 'guidance');
    await saveSection(db, teamId, 'guidance', { items: [POLICY, ...long] }, draft.updatedAt);
    const { setId, ids } = await propose([
      change({ value: { category: 'other', title: 'Short one', text: 'y'.repeat(half) } }),
      change({ value: { category: 'other', title: 'Too long', text: 'z'.repeat(POLICY_LIMIT) } }),
      change({ section: 'observations', value: { title: 'Asks for a refund', condition: 'The customer wants money back.' } }),
      change({ value: { category: 'other', title: 'Short two', text: 'w'.repeat(room - half) } }),
    ]);
    const before = (await getSection(db, teamId, 'draft', 'guidance')).updatedAt;

    expect(await keepSet(db, teamId, setId, 'Ada')).toEqual({
      kept: ids.length - 1,
      failed: [{ id: ids[1], error: `Policies can hold ${MAX_GUIDANCE_TOTAL.toLocaleString('en-US')} characters in all.` }],
    });
    const guidance = await getSection(db, teamId, 'draft', 'guidance');
    expect(guidance.value.items.map(item => item.title)).toEqual(['Refund window', ...long.map(item => item.title), 'Short one', 'Short two']);
    expect(guidance.updatedAt).not.toBe(before);
    expect((await draftOf('observations')).items.map(item => item.title)).toEqual(['Angry customer', 'Asks for a refund']);
    expect(await statusOf(setId)).toEqual(['kept', 'pending', 'kept', 'kept']);
  });

  it('drops every pending change in a set', async () => {
    const { setId, ids } = await propose([change({}), change({ section: 'glossary', value: { term: 'SKU', meaning: 'A product code.' } })]);
    await keepChange(db, teamId, ids[0]!, { by: 'Ada', section: 'guidance' });
    expect(await dropSet(db, teamId, setId, 'Ada')).toBe(1);
    expect(await statusOf(setId)).toEqual(['kept', 'dropped']);
  });

  it('keeps teams apart', async () => {
    const { setId, ids } = await propose([change({})]);
    const { teamId: otherTeam } = await createTestTeam(db, { accountId: teamId + 1 });
    expect(await keepChange(db, otherTeam, ids[0]!, { by: 'Eve', section: 'guidance' })).toEqual(NOT_FOUND);
    expect(await dropChange(db, otherTeam, ids[0]!, 'Eve')).toBe(false);
    expect(await keepSet(db, otherTeam, setId, 'Eve')).toEqual({ kept: 0, failed: [] });
    expect(await dropSet(db, otherTeam, setId, 'Eve')).toBe(0);
    expect(await statusOf(setId)).toEqual(['pending']);
    expect((await getSection(db, otherTeam, 'draft', 'guidance')).value.items).toEqual([]);
  });
});

// A trigger that fails the step after the question is added: marking the change kept.
async function failMarkingKept(work: () => Promise<unknown>) {
  await db.query(`create or replace function agent.fail_keep() returns trigger language plpgsql as $$
    begin raise exception 'keep failed'; end $$`);
  await db.query(`create trigger fail_keep before update on agent.changes for each row when (new.status = 'kept')
    execute function agent.fail_keep()`);
  try {
    await expect(work()).rejects.toThrow('keep failed');
  } finally {
    await db.query('drop trigger fail_keep on agent.changes');
    await db.query('drop function agent.fail_keep()');
  }
}

describe('a keep that fails after the question step', () => {
  const QUESTION = { question: 'Do you ship to Canada?', expected: 'Yes, in 5 days.' };

  it('leaves no question behind from one change', async () => {
    const { setId, ids } = await propose([change({ section: 'tests', value: QUESTION })]);
    await failMarkingKept(() => keepChange(db, teamId, ids[0]!, { by: 'Ada', section: 'tests' }));
    expect(await listQuestions(db, teamId)).toEqual([]);
    expect(await statusOf(setId)).toEqual(['pending']);
  });

  it('leaves no question behind from a whole set, so a retry adds it once', async () => {
    const { setId } = await propose([change({ section: 'tests', value: QUESTION })]);
    await failMarkingKept(() => keepSet(db, teamId, setId, 'Ada'));
    expect(await listQuestions(db, teamId)).toEqual([]);
    expect(await statusOf(setId)).toEqual(['pending']);
    expect(await keepSet(db, teamId, setId, 'Ada')).toEqual({ kept: 1, failed: [] });
    expect(await listQuestions(db, teamId)).toHaveLength(1);
  });
});

describe('removing policies other policies link to', () => {
  const needs = (id: string, extra: object = {}) => ({ ...POLICY, id, title: `Policy ${id}`, links: [{ kind: 'needs' as const, target: 'p1' }], ...extra });
  const remove = (id: string) => change({ op: 'remove', item_id: id, value: null });
  const useItems = async (items: object[]) => {
    const draft = await getSection(db, teamId, 'draft', 'guidance');
    await saveSection(db, teamId, 'guidance', { items } as never, draft.updatedAt);
  };

  it('keeps every removal in a set, whatever they link to', async () => {
    await useItems([POLICY, needs('p2'), needs('p3', { links: [{ kind: 'overrides', target: 'p2' }] })]);
    const { setId } = await propose([remove('p1'), remove('p2'), remove('p3')]);
    expect(await keepSet(db, teamId, setId, 'Ada')).toEqual({ kept: 3, failed: [] });
    expect((await draftOf('guidance')).items).toEqual([]);
  });

  it('keeps the same removals one at a time', async () => {
    await useItems([POLICY, needs('p2'), needs('p3', { links: [{ kind: 'overrides', target: 'p2' }] })]);
    const { ids } = await propose([remove('p1'), remove('p2'), remove('p3')]);
    for (const id of ids) expect(await keepChange(db, teamId, id, { by: 'Ada', section: 'guidance' })).toBe('kept');
    expect((await draftOf('guidance')).items).toEqual([]);
  });

  it('keeps one removal and then the rest together', async () => {
    const twoLinks = [{ kind: 'overrides', target: 'p1' }, { kind: 'never_with', target: 'p2' }];
    await useItems([POLICY, needs('p2'), needs('p3', { links: twoLinks })]);
    const { setId, ids } = await propose([remove('p1'), remove('p2'), remove('p3')]);
    expect(await keepChange(db, teamId, ids[0]!, { by: 'Ada', section: 'guidance' })).toBe('kept');
    expect(await keepSet(db, teamId, setId, 'Ada')).toEqual({ kept: 2, failed: [] });
    expect((await draftOf('guidance')).items).toEqual([]);
  });

  it('takes the links to a removed policy off the ones that stay', async () => {
    await useItems([POLICY, needs('p2', { when: 'Someone asks for money back' })]);
    const { ids } = await propose([remove('p1')]);
    expect(await keepChange(db, teamId, ids[0]!, { by: 'Ada', section: 'guidance' })).toBe('kept');
    expect((await draftOf('guidance')).items).toMatchObject([{ id: 'p2', links: [], enabled: true }]);
  });

  it('turns off a policy that would start applying in every chat', async () => {
    await useItems([POLICY, needs('p2')]);
    const { ids } = await propose([remove('p1')]);
    expect(await keepChange(db, teamId, ids[0]!, { by: 'Ada', section: 'guidance' })).toBe('kept');
    expect((await draftOf('guidance')).items).toMatchObject([{ id: 'p2', links: [], enabled: false }]);
  });

  it('keeps an update to a policy whose link went with a removal in the same set', async () => {
    await useItems([POLICY, needs('p2', { when: 'Someone asks for money back' })]);
    const { setId } = await propose([remove('p1'), change({ op: 'update', item_id: 'p2', value: { text: 'Offer store credit.' } })]);
    expect(await keepSet(db, teamId, setId, 'Ada')).toEqual({ kept: 2, failed: [] });
    expect((await draftOf('guidance')).items).toMatchObject([{ id: 'p2', text: 'Offer store credit.', links: [], enabled: true }]);
  });

  it('still refuses to remove a policy someone rewrote', async () => {
    await useItems([POLICY, needs('p2')]);
    const { ids } = await propose([remove('p2')]);
    await useItems([POLICY, needs('p2', { text: 'Rewritten by hand.' })]);
    expect(await keepChange(db, teamId, ids[0]!, { by: 'Ada', section: 'guidance' })).toEqual(MOVED_ON);
  });
});
