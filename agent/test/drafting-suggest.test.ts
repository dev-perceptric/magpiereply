import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import type { Db } from '../src/db.js';
import { AI_SECTIONS } from '../src/drafting/types.js';
// The examples the dashboard puts in the ChatGPT prompts. Testing them here keeps the two sides in step.
// @ts-expect-error The dashboard is plain JavaScript, with no types.
import { SAMPLE_CHANGES } from '../../app/javascript/dashboard/routes/dashboard/aiAgent/constants/aiAppTraining.js';
import { createTestTeam, freshDb, internalApp, internalCall } from './helpers.js';

const ACCOUNT_ID = 4;
const BASE = `/internal/accounts/${ACCOUNT_ID}/ai`;
const samples = Object.entries(SAMPLE_CHANGES as Record<string, object>).map(([section, change]) => ({ section, ...change, reason: 'Why.' }));

let db: Db;
beforeEach(async () => {
  db ??= await freshDb();
  await db.query('truncate agent.teams restart identity cascade');
  await createTestTeam(db, { accountId: ACCOUNT_ID });
});
afterAll(async () => {
  await db?.end();
});

const paste = async (body: unknown) => {
  const response = await internalApp(db).request(`${BASE}/sets/paste`, internalCall('POST', body));
  return { status: response.status, body: (await response.json()) as any };
};
const setCount = async () => (await db.query<{ n: number }>('select count(*)::int as n from agent.change_sets')).rows[0]!.n;

describe('pasting an answer from an AI app', () => {
  it('takes the example of every section the prompts show', async () => {
    expect(samples.map(sample => sample.section).sort()).toEqual([...AI_SECTIONS].sort());

    const { status, body } = await paste({ note: 'A bakery', changes: samples, by: 'Ada' });

    expect(status).toBe(201);
    expect(body).toMatchObject({ saved: samples.length, dropped: 0 });
    expect(body.set).toMatchObject({ status: 'ready', origin: 'mcp', request: 'A bakery', created_by: 'Ada' });
    expect(body.changes.every((change: any) => change.status === 'pending')).toBe(true);
  });

  it('leaves out what does not fit and says how many', async () => {
    const { body } = await paste({ note: 'Tests', changes: [{ section: 'tests', op: 'add', value: { question: 'No answer?' } }, samples[0]] });

    expect(body).toMatchObject({ saved: 1, dropped: 1 });
  });

  it('leaves no empty set behind when nothing fits', async () => {
    for (const changes of [[{ section: 'tests', op: 'add', value: { question: 'No answer?' } }], [{ section: 'tools', op: 'add' }], []]) {
      const { status, body } = await paste({ note: 'Nope', changes });
      expect(status).toBe(422);
      expect(body.error).toContain("couldn't use any of these");
    }
    expect(await setCount()).toBe(0);
  });
});
