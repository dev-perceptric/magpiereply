import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { startRun } from '../src/answers/store.js';
import type { BrainAnswer, BrainClient } from '../src/brain.js';
import type { AppClient } from '../src/chatwoot.js';
import { addSnippet } from '../src/content.js';
import type { Db } from '../src/db.js';
import { ANSWER_SEARCHES_PER_MONTH, BUILDS_PER_MONTH } from '../src/drafting/limits.js';
import type { ProposedChange } from '../src/drafting/types.js';
import { BUILD_FAILED } from '../src/jobs/build.js';
import { failStuckSetups, runSetup, SETUP_FAILED } from '../src/jobs/setup.js';
import { addWebsite, saveRead, saveReadFailure } from '../src/sources.js';
import { getSection, saveSection } from '../src/train/sections.js';
import { createTestTeam, ENCRYPTION_KEY, freshDb, internalApp, internalCall } from './helpers.js';

let db: Db;
let teamId: number;
const ACCOUNT_ID = 4;
const CONVERSATIONS = [{ id: 7, messages: [{ role: 'customer' as const, content: 'Do you ship to Canada?' }] }];
const enqueueSetup = vi.fn(async (_id: number) => undefined);
const wait = vi.fn(async (_id: number) => undefined);

async function call(method: string, path = '/auto_setup', body?: unknown, accountId = ACCOUNT_ID) {
  const response = await internalApp(db, { enqueueSetup }).request(`/internal/accounts/${accountId}${path}`, internalCall(method, body));
  return { status: response.status, body: (await response.json()) as any };
}
const start = (conversations: unknown[] = CONVERSATIONS) => call('POST', '/auto_setup', { conversations, by: 'Ada' });
const show = async () => (await call('GET')).body;

const change = (over: Partial<ProposedChange>): ProposedChange => ({
  section: 'guidance',
  op: 'add',
  item_id: null,
  value: { category: 'other', title: 'Refunds', text: 'Send refund requests to the team.' },
  reason: 'The site says so.',
  sources: [{ kind: 'page', title: 'Refunds', url: 'https://acme.test/refunds', conversation_id: null, turn_id: null }],
  conflicts_with: [],
  ...over,
});
const CHANGES = [
  change({}),
  change({ section: 'basics', op: 'update', value: { tone: 'warm' } }),
  change({ section: 'agent', op: 'update', value: { company_summary: 'Acme sells bikes.' } }),
  change({ section: 'glossary', value: { term: 'SKU', meaning: 'A product code.' } }),
  change({ section: 'tests', value: { question: 'Do you ship to Canada?', expected: 'Yes.' } }),
];
const answer = (question: string, kind: BrainAnswer['kind']): BrainAnswer => ({ question, topic: 'Topic', kind, answer: kind === 'found' ? 'Yes.' : '', asked: 1, money: false, sources: [], options: [] });

function stubBrain({ changes = CHANGES, fails = [] as string[] } = {}) {
  const calls: string[] = [];
  const step = <T>(name: string, result: T) => async () => {
    calls.push(name);
    if (fails.includes(name)) throw new Error('down');
    return result;
  };
  const brain = {
    putKnowledge: step('sync', { articles: 1, pieces: 1 }),
    answers: step('answers', { questions: [answer('Do you ship to Canada?', 'missing'), answer('What are your hours?', 'found'), answer('Where is my order?', 'live')], cost_usd: '0.4' }),
    build: step('build', { changes, usage: [], cost_usd: '0.7', failed_sections: [] }),
  } as unknown as BrainClient;
  return { brain, calls };
}
const run = (brain: BrainClient) =>
  runSetup(
    {
      db,
      encryptionKey: ENCRYPTION_KEY,
      appClientFor: () => ({ listPortals: async () => [], listPublishedArticles: async () => [] }) as unknown as AppClient,
      brain,
      publicAppUrl: 'https://app.test',
      recheckAnswers: async () => undefined,
      refreshVoice: async () => undefined,
      wait,
    },
    enqueueSetup.mock.lastCall![0],
  );
const usage = async () => (await db.query('select kind, cost_usd::float as cost from agent.usage where team_id = $1 order by kind', [teamId])).rows;
const items = async (section: 'guidance' | 'glossary') => (await getSection(db, teamId, 'draft', section)).value.items as any[];

beforeEach(async () => {
  db ??= await freshDb();
  await db.query('truncate agent.teams restart identity cascade');
  ({ teamId } = await createTestTeam(db, { accountId: ACCOUNT_ID }));
  vi.clearAllMocks();
});
afterAll(async () => {
  await db?.end();
});

describe('starting a setup', () => {
  it('needs something to read, and counts a website that is still being read', async () => {
    expect(await start([])).toMatchObject({ status: 422, body: { error: 'Add a website, a file or a help center first, or let Magpie read past conversations.' } });
    expect(await usage()).toEqual([]);
    await addWebsite(db, teamId, 'https://acme.test');
    expect(await start([])).toMatchObject({ status: 202, body: { setup: { status: 'working', stage: 'reading' } } });
  });

  it('starts once when two tabs press together', async () => {
    const answers = await Promise.all([start(), start()]);
    expect(answers.map(({ status }) => status).sort()).toEqual([202, 409]);
    expect(enqueueSetup).toHaveBeenCalledTimes(1);
    expect(await usage()).toHaveLength(2);
  });

  it('waits for a search that is already going', async () => {
    await startRun(db, teamId, { usageId: 1, input: {} });
    expect((await start()).body.error).toBe("Magpie is still looking for answers. Try again once it's done.");
  });

  it('stops at the monthly limit, and goes on without answers when only those ran out', async () => {
    for (let n = 0; n < ANSWER_SEARCHES_PER_MONTH; n += 1) await db.query("insert into agent.usage (team_id, kind) values ($1, 'answers')", [teamId]);
    expect((await start()).status).toBe(202);
    const { brain, calls } = stubBrain();
    await run(brain);
    expect(calls).toEqual(['sync', 'build']);
    expect((await show()).setup.status).toBe('ready');
    for (let n = 1; n < BUILDS_PER_MONTH; n += 1) await db.query("insert into agent.usage (team_id, kind) values ($1, 'build')", [teamId]);
    expect((await start()).status).toBe(429);
  });

  it('answers 503 without a queue and nothing for an account without a team', async () => {
    expect((await internalApp(db).request(`/internal/accounts/${ACCOUNT_ID}/auto_setup`, internalCall('POST', { conversations: CONVERSATIONS }))).status).toBe(503);
    expect((await call('GET', '/auto_setup', undefined, 99)).body).toEqual({ setup: null, answers: null, agent: null });
  });
});

describe('running a setup', () => {
  it('fills in the draft, finds answers and leaves the live agent alone', async () => {
    await start();
    const { brain, calls } = stubBrain();
    await run(brain);
    expect(calls[0]).toBe('sync');
    expect(calls.slice(1).sort()).toEqual(['answers', 'build']);
    expect(await show()).toMatchObject({
      setup: { status: 'ready', error: null },
      answers: 'ready',
      agent: { name: 'Magpie', tone: 'warm', company: 'Acme sells bikes.', policies: ['Refunds'], glossary: 1, tests: 1, answers: { answered: 1, total: 2 } },
    });
    expect((await getSection(db, teamId, 'live', 'guidance')).value.items).toEqual([]);
    expect(await usage()).toEqual([{ kind: 'answers', cost: 0.4 }, { kind: 'build', cost: 0.7 }]);
    const row = (await db.query('select input, created_by from agent.setups')).rows[0];
    expect(row).toEqual({ input: null, created_by: 'Ada' });
    await run(brain);
    expect(calls).toHaveLength(3);
  });

  it('waits while a website is being read, then goes on', async () => {
    const site = (await addWebsite(db, teamId, 'https://acme.test'))!;
    await start([]);
    const { brain, calls } = stubBrain();
    await run(brain);
    expect(wait).toHaveBeenCalledTimes(1);
    expect(calls).toEqual([]);
    await saveRead(db, site.id, [{ url: 'https://acme.test/', title: 'Home', body: 'We sell bikes.' }] as never);
    await run(brain);
    expect(calls).toHaveLength(3);
    expect((await show()).setup.status).toBe('ready');
  });

  it('gives the month back when the website could not be read', async () => {
    const site = (await addWebsite(db, teamId, 'https://acme.test'))!;
    await start([]);
    await saveReadFailure(db, site.id, "We couldn't open that website.");
    await run(stubBrain().brain);
    expect((await show()).setup).toMatchObject({ status: 'failed', error: "We couldn't open that website." });
    expect(await usage()).toEqual([]);
  });

  it('never writes over what a person wrote', async () => {
    const agent = await getSection(db, teamId, 'draft', 'agent');
    await saveSection(db, teamId, 'agent', { ...agent.value, company_summary: 'Ours.' }, agent.updatedAt);
    const guidance = await getSection(db, teamId, 'draft', 'guidance');
    const own = { id: 'own1', category: 'other', title: 'Refunds', text: 'Ours too.', enabled: true, when: '', weight: 'medium', priority: 0, labels: [], links: [], observation_ids: [], saved_reply_ids: [], raise_effort: false, review_tools: false };
    await saveSection(db, teamId, 'guidance', { items: [own] } as never, guidance.updatedAt);
    await start();
    await run(stubBrain().brain);
    expect((await getSection(db, teamId, 'draft', 'agent')).value.company_summary).toBe('Ours.');
    expect((await items('guidance')).map(item => item.text)).toEqual(['Ours too.']);
    expect(await items('glossary')).toHaveLength(1);
    // Those two wait for a person.
    const { set_id: setId } = (await show()).setup;
    expect((await call('GET', `/ai/sets/${setId}`)).body.set.counts).toEqual({ pending: 2, kept: 3, dropped: 0 });
  });

  it('is ready without answers when only that part failed', async () => {
    await start();
    await run(stubBrain({ fails: ['answers'] }).brain);
    expect(await show()).toMatchObject({ setup: { status: 'ready' }, answers: 'failed', agent: { policies: ['Refunds'] } });
  });

  it('says when the drafting failed, and keeps the answers it found', async () => {
    await start();
    await run(stubBrain({ fails: ['build'] }).brain);
    expect(await show()).toMatchObject({ setup: { status: 'failed', error: BUILD_FAILED }, answers: 'ready', agent: { answers: { answered: 1 } } });
  });

  it('gives the month back when it never got as far as the AI', async () => {
    await addSnippet(db, teamId, { title: 'Hours', body: 'We open at 9.' });
    await start();
    await run(stubBrain({ fails: ['sync'] }).brain);
    expect((await show()).setup).toMatchObject({ status: 'failed', error: SETUP_FAILED });
    expect(await usage()).toEqual([]);
  });

  it('ends one whose job was lost', async () => {
    await start();
    expect(await failStuckSetups(db)).toBe(0);
    await db.query("update agent.setups set updated_at = now() - interval '40 minutes'");
    expect(await failStuckSetups(db)).toBe(1);
    expect((await show()).setup.status).toBe('failed');
  });
});

describe('undoing a kept set', () => {
  it('takes everything back out, unless it was edited since', async () => {
    await start();
    await run(stubBrain().brain);
    const { set_id: setId } = (await show()).setup;
    const [policy] = await items('guidance');
    const guidance = await getSection(db, teamId, 'draft', 'guidance');
    await saveSection(db, teamId, 'guidance', { items: [{ ...policy, text: 'Edited.' }] } as never, guidance.updatedAt);
    expect(await call('POST', `/ai/sets/${setId}/undo`, { by: 'Ada' })).toMatchObject({ status: 409, body: { error: 'This was edited since, so it stays. Change it on its page.' } });
    expect((await show()).agent).toMatchObject({ glossary: 1, tests: 1 });

    const edited = await getSection(db, teamId, 'draft', 'guidance');
    await saveSection(db, teamId, 'guidance', { items: [policy] } as never, edited.updatedAt);
    expect(await call('POST', `/ai/sets/${setId}/undo`, { by: 'Ada' })).toMatchObject({ status: 200, body: { set: { counts: { kept: 0, dropped: 5 } } } });
    expect((await show()).agent).toMatchObject({ tone: 'neutral', company: '', policies: [], glossary: 0, tests: 0 });
  });
});
