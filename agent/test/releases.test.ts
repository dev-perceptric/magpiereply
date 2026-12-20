import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import type { Db } from '../src/db.js';
import { listReleases, publishTrain, rollbackTo } from '../src/train/releases.js';
import { getSection, saveSection, unpublishedSections } from '../src/train/sections.js';
import type { GuidanceItem } from '../src/train/types.js';
import { POLICY_DEFAULTS, createTestTeam, freshDb } from './helpers.js';

const BASICS = { name: 'Pip', tone: 'warm', length: 'short' } as const;
const GUIDELINE: GuidanceItem = { id: 'g1', category: 'other', title: 'Say sorry once', text: 'Apologize at most once per chat.', enabled: true, ...POLICY_DEFAULTS };

let db: Db;
let teamId: number;

describe('releases', () => {
  beforeEach(async () => {
    db = await freshDb();
    teamId = (await createTestTeam(db)).teamId;
  });
  afterAll(async () => {
    await db?.end();
  });

  it('publishing makes release 1 with the changed sections and a snapshot', async () => {
    await saveSection(db, teamId, 'basics', BASICS, null);
    const { sections, release } = await publishTrain(db, teamId, { note: 'First', by: 'Ana' });
    expect(sections).toEqual(['basics']);
    expect(release).toMatchObject({ number: 1, note: 'First', sections: ['basics'], by: 'Ana', rolledBackFrom: null });
    const snap = await db.query('select snapshot from agent.releases where team_id = $1', [teamId]);
    expect(snap.rows[0].snapshot.basics).toEqual(BASICS);
  });

  it('publishing with nothing changed makes no release', async () => {
    expect((await publishTrain(db, teamId, { note: '', by: null })).release).toBeNull();
    expect(await listReleases(db, teamId)).toEqual([]);
  });

  it('two publishes at once get different numbers', async () => {
    await saveSection(db, teamId, 'basics', BASICS, null);
    await saveSection(db, teamId, 'guidance', { items: [GUIDELINE] }, null);
    const results = await Promise.all([
      publishTrain(db, teamId, { note: 'a', by: null }),
      publishTrain(db, teamId, { note: 'b', by: null }),
    ]);
    const numbers = results.map(result => result.release?.number).filter(Boolean);
    expect(new Set(numbers).size).toBe(numbers.length);
    expect(numbers.length).toBeGreaterThan(0);
  });

  it('rollback restores live and draft and records a new release', async () => {
    await saveSection(db, teamId, 'basics', BASICS, null);
    await publishTrain(db, teamId, { note: '', by: null });
    const draft = await getSection(db, teamId, 'draft', 'basics');
    await saveSection(db, teamId, 'basics', { ...BASICS, name: 'Bo' }, draft.updatedAt);
    await publishTrain(db, teamId, { note: '', by: null });
    const release = await rollbackTo(db, teamId, 1, 'Ana');
    expect(release).toMatchObject({ number: 3, note: 'Rolled back to version 1', rolledBackFrom: 1 });
    expect((await getSection(db, teamId, 'live', 'basics')).value.name).toBe('Pip');
    expect((await getSection(db, teamId, 'draft', 'basics')).value.name).toBe('Pip');
    expect(await unpublishedSections(db, teamId)).toEqual([]);
  });

  it('rollback removes sections the release did not have', async () => {
    await saveSection(db, teamId, 'basics', BASICS, null);
    await publishTrain(db, teamId, { note: '', by: null });
    await saveSection(db, teamId, 'procedures', { items: [] }, null);
    await publishTrain(db, teamId, { note: '', by: null });
    await rollbackTo(db, teamId, 1, null);
    expect((await getSection(db, teamId, 'live', 'procedures')).updatedAt).toBeNull();
    expect((await getSection(db, teamId, 'draft', 'procedures')).updatedAt).toBeNull();
    expect(await unpublishedSections(db, teamId)).toEqual([]);
  });

  it('rollback to a missing number answers missing', async () => {
    expect(await rollbackTo(db, teamId, 9, null)).toBe('missing');
  });
});
