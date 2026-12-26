import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { AppClient } from '../src/chatwoot.js';
import { createBrainClient, type BrainBuildRequest, type BrainClient, type BrainDraftResult } from '../src/brain.js';
import { addSnippet } from '../src/content.js';
import type { Db } from '../src/db.js';
import { BUILDS_PER_MONTH, limitMessage } from '../src/drafting/limits.js';
import { createSet, getSet } from '../src/drafting/store.js';
import type { ChangeSource, ProposedChange } from '../src/drafting/types.js';
import { BUILD_FAILED, runBuild } from '../src/jobs/build.js';
import { listQuestions } from '../src/questions.js';
import { addWebsite } from '../src/sources.js';
import { getSection } from '../src/train/sections.js';
import { monthSpend } from '../src/trust.js';
import { createTestTeam, ENCRYPTION_KEY, freshDb, internalApp, internalCall, startStubBrain } from './helpers.js';

let db: Db;
let teamId: number;
const ACCOUNT_ID = 4;
const BASE = `/internal/accounts/${ACCOUNT_ID}/ai`;
const SOURCE: ChangeSource = { kind: 'page', title: 'Shipping', url: 'https://acme.test/ship', conversation_id: null, turn_id: null };
const good: ProposedChange = {
  section: 'guidance',
  op: 'add',
  item_id: null,
  value: { category: 'other', title: 'Shipping', text: 'We ship in 2 days.' },
  reason: 'The site says so.',
  sources: [SOURCE],
  conflicts_with: [],
};
const CONVERSATIONS = [{ id: 7, messages: [{ role: 'customer' as const, content: 'Where is my order?' }] }];

const enqueueBuild = vi.fn(async (_setId: number) => undefined);
const call = (body: unknown = {}, extra: Record<string, unknown> = {}) =>
  internalApp(db, { enqueueBuild, ...extra }).request(`${BASE}/builds`, internalCall('POST', body));
const json = async (response: Response) => (await response.json()) as Record<string, any>;

function appClient(): AppClient {
  return {
    listPortals: async () => [],
    listPublishedArticles: async () => [],
  } as unknown as AppClient;
}

function stubBrain(result: Partial<BrainDraftResult> | Error = {}) {
  const builds: BrainBuildRequest[] = [];
  const events: string[] = [];
  const brain = {
    putKnowledge: async () => (events.push('sync'), { articles: 0, pieces: 0 }),
    build: async (request: BrainBuildRequest) => {
      events.push('build');
      builds.push(request);
      if (result instanceof Error) throw result;
      return { changes: [good], usage: [], cost_usd: '0.5', failed_sections: [], ...result } as BrainDraftResult;
    },
  } as unknown as BrainClient;
  return { brain, builds, events };
}

const deps = (brain: BrainClient) => ({ db, encryptionKey: ENCRYPTION_KEY, appClientFor: () => appClient(), brain, publicAppUrl: 'https://app.test', recheckAnswers: async () => undefined, refreshVoice: async () => undefined });
const raw = async (setId: number) => (await db.query('select * from agent.change_sets where id = $1', [setId])).rows[0];

async function startBuild() {
  const response = await call({ conversations: CONVERSATIONS, by: 'Ada' });
  expect(response.status).toBe(202);
  return Number((await json(response)).set.id);
}

beforeEach(async () => {
  db ??= await freshDb();
  await db.query('truncate agent.teams restart identity cascade');
  ({ teamId } = await createTestTeam(db, { accountId: ACCOUNT_ID }));
  enqueueBuild.mockClear();
});
afterAll(async () => {
  await db?.end();
});

describe('POST /builds', () => {
  it('starts a build and runs it to ready', async () => {
    const setId = await startBuild();
    expect(enqueueBuild).toHaveBeenCalledWith(setId);
    expect((await raw(setId)).input).toEqual({ conversations: CONVERSATIONS });
    const usage = await db.query("select kind from agent.usage where team_id = $1", [teamId]);
    expect(usage.rows).toEqual([{ kind: 'build' }]);
    const { brain, builds } = stubBrain();
    await runBuild(deps(brain), setId);
    const { set, changes } = (await getSet(db, teamId, setId))!;
    expect(set.status).toBe('ready');
    expect(changes).toHaveLength(1);
    expect(builds[0]).toMatchObject({ team_id: String(teamId), conversations: CONVERSATIONS });
    const cost = await db.query('select cost_usd::text as c from agent.usage where team_id = $1', [teamId]);
    expect(Number(cost.rows[0].c)).toBeCloseTo(0.5);
  });

  it('refuses a second build while one works', async () => {
    await startBuild();
    const response = await call({ conversations: CONVERSATIONS });
    expect(response.status).toBe(409);
    expect((await json(response)).error).toBe("Magpie is still building. It'll be ready in a few minutes.");
  });

  it('starts one build when two tabs press Build together', async () => {
    const answers = await Promise.all([call({ conversations: CONVERSATIONS }), call({ conversations: CONVERSATIONS })]);
    expect(answers.map(answer => answer.status).sort()).toEqual([202, 409]);
    const refused = answers.find(answer => answer.status === 409)!;
    expect((await json(refused)).error).toBe("Magpie is still building. It'll be ready in a few minutes.");
    expect(enqueueBuild).toHaveBeenCalledTimes(1);
    // The refused one gives its place in the month back.
    const usage = await db.query('select count(*)::int as n from agent.usage where team_id = $1', [teamId]);
    expect(usage.rows[0].n).toBe(1);
  });

  it('refuses while content is still reading', async () => {
    await addWebsite(db, teamId, 'https://acme.test');
    const response = await call({ conversations: CONVERSATIONS });
    expect(response.status).toBe(409);
    expect((await json(response)).error).toBe("Magpie is still reading your content. Build once it's ready.");
  });

  it('refuses with nothing to read', async () => {
    const response = await call({ conversations: [] });
    expect(response.status).toBe(422);
    expect((await json(response)).error).toBe('Add a website, a file or a help center first, or let Magpie read past conversations.');
    await addSnippet(db, teamId, { title: 'Hours', body: 'We open at 9.' });
    expect((await call({ conversations: [] })).status).toBe(202);
  });

  it('refuses the 4th build of the month', async () => {
    for (let n = 0; n < BUILDS_PER_MONTH; n += 1) await db.query("insert into agent.usage (team_id, kind) values ($1, 'build')", [teamId]);
    const response = await call({ conversations: CONVERSATIONS });
    expect(response.status).toBe(429);
    const usage = await db.query("select count(*)::int as n from agent.change_sets where team_id = $1", [teamId]);
    expect(usage.rows[0].n).toBe(0);
    expect((await json(response)).error).toContain(limitMessage('limit', 'build', '').slice(0, 20));
  });

  it('answers 503 without a queue', async () => {
    const response = await internalApp(db).request(`${BASE}/builds`, internalCall('POST', { conversations: CONVERSATIONS }));
    expect(response.status).toBe(503);
  });
});

describe('runBuild', () => {
  it('syncs knowledge before drafting, also for a team in mode off', async () => {
    await db.query("update agent.teams set mode = 'off' where id = $1", [teamId]);
    const setId = await startBuild();
    const { brain, events } = stubBrain();
    await runBuild(deps(brain), setId);
    expect(events).toEqual(['sync', 'build']);
    expect((await getSet(db, teamId, setId))!.set.status).toBe('ready');
  });

  it('clears the conversations when the build ends', async () => {
    const ready = await startBuild();
    await runBuild(deps(stubBrain().brain), ready);
    expect((await raw(ready)).input).toBeNull();
    const failed = (await createSet(db, teamId, { origin: 'build', by: 'Ada', input: { conversations: CONVERSATIONS } })) as number;
    await runBuild(deps(stubBrain(new Error('boom')).brain), failed);
    expect((await raw(failed)).input).toBeNull();
  });

  it('says which sections a partly failed build missed', async () => {
    const setId = await startBuild();
    await runBuild(deps(stubBrain({ failed_sections: ['guidance', 'observations', 'escalation'] }).brain), setId);
    const { set } = (await getSet(db, teamId, setId))!;
    expect(set).toMatchObject({ status: 'ready', missed_sections: ['guidance', 'observations', 'escalation'] });
  });

  it('misses nothing when the whole build worked', async () => {
    const setId = await startBuild();
    await runBuild(deps(stubBrain({ failed_sections: undefined }).brain), setId);
    expect((await getSet(db, teamId, setId))!.set.missed_sections).toEqual([]);
  });

  it('a failed brain call fails the set with the sentence', async () => {
    const setId = await startBuild();
    await runBuild(deps(stubBrain(new Error('boom')).brain), setId);
    const { set } = (await getSet(db, teamId, setId))!;
    expect(set).toMatchObject({ status: 'failed', error: BUILD_FAILED });
    expect(BUILD_FAILED).toBe("Magpie couldn't finish building. Try again, or draft one page at a time.");
    const usage = await db.query('select count(*)::int as n from agent.usage where team_id = $1', [teamId]);
    expect(usage.rows[0].n).toBe(1);
  });
});

describe('Build my agent from end to end', () => {
  const COST = '0.71234';
  const CHANGES: ProposedChange[] = [
    good,
    { ...good, section: 'glossary', value: { term: 'SKU', meaning: 'A product code.' } },
    { ...good, section: 'tests', value: { question: 'Do you ship to Canada?', expected: 'Yes, in 5 days.' } },
  ];

  it('builds, keeps the whole set as drafts and counts what it cost', async () => {
    const stub = await startStubBrain({
      [`/magpie/knowledge/${teamId}`]: { articles: 0, pieces: 0 },
      '/magpie/build': { changes: CHANGES, usage: [], cost_usd: COST, failed_sections: [] },
    });
    try {
      const setId = await startBuild();
      await runBuild(deps(createBrainClient(stub.url, 'brain-key')), setId);
      expect(stub.requests.map(({ method, path }) => `${method} ${path}`)).toEqual([`PUT /magpie/knowledge/${teamId}`, 'POST /magpie/build']);
      expect(stub.requests[1]).toMatchObject({ authorization: 'Bearer brain-key', body: { team_id: String(teamId), conversations: CONVERSATIONS } });

      const ask = async (method: string, path: string, body?: unknown) =>
        json(await internalApp(db).request(`/internal/accounts/${ACCOUNT_ID}${path}`, internalCall(method, body)));
      const built = await ask('GET', `/ai/sets/${setId}`);
      expect(built.set).toMatchObject({ status: 'ready', dropped: 0, cost_usd: COST });

      const kept = await ask('POST', `/ai/sets/${setId}/keep`, { by: 'Ada' });
      expect(kept).toMatchObject({ kept: CHANGES.length, failed: [] });
      expect((await getSection(db, teamId, 'draft', 'guidance')).value.items).toMatchObject([{ title: 'Shipping', text: 'We ship in 2 days.' }]);
      expect((await getSection(db, teamId, 'draft', 'glossary')).value.items).toMatchObject([{ term: 'SKU', meaning: 'A product code.' }]);
      expect((await listQuestions(db, teamId)).map(item => [item.question, item.expected])).toEqual([['Do you ship to Canada?', 'Yes, in 5 days.']]);
      // Nothing is live until a person publishes.
      expect((await getSection(db, teamId, 'live', 'guidance')).value.items).toEqual([]);
      expect((await getSection(db, teamId, 'live', 'glossary')).value.items).toEqual([]);

      const spend = await ask('GET', '/spend?days=30');
      expect(spend.other.drafting_usd).toBe(COST);
      expect(spend.month).toMatchObject({ drafting_usd: COST, cost_usd: COST });
      expect(await monthSpend(db, teamId)).toBeCloseTo(Number(COST));
    } finally {
      await stub.stop();
    }
  });
});
