import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createBrainClient, type BrainBuildRequest, type BrainClient, type BrainDraftResult } from '../src/brain.js';
import type { Db } from '../src/db.js';
import { reserveAiRequest } from '../src/drafting/limits.js';
import { createSet, getSet } from '../src/drafting/store.js';
import type { ChangeSource, ProposedChange } from '../src/drafting/types.js';
import { BUILD_FAILED, runBuild } from '../src/jobs/build.js';
import { listQuestions } from '../src/questions.js';
import { getSection } from '../src/train/sections.js';
import { monthSpend } from '../src/trust.js';
import { createTestTeam, freshDb, internalApp, internalCall, startStubBrain } from './helpers.js';

let db: Db;
let teamId: number;
const ACCOUNT_ID = 4;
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

const json = async (response: Response) => (await response.json()) as Record<string, any>;

function stubBrain(result: Partial<BrainDraftResult> | Error = {}) {
  const builds: BrainBuildRequest[] = [];
  const brain = {
    build: async (request: BrainBuildRequest) => {
      builds.push(request);
      if (result instanceof Error) throw result;
      return { changes: [good], usage: [], cost_usd: '0.5', failed_sections: [], ...result } as BrainDraftResult;
    },
  } as unknown as BrainClient;
  return { brain, builds };
}

const deps = (brain: BrainClient) => ({ db, brain });
const raw = async (setId: number) => (await db.query('select * from agent.change_sets where id = $1', [setId])).rows[0];

async function startBuild() {
  const usageId = (await reserveAiRequest(db, teamId, 'build')) as number;
  return (await createSet(db, teamId, { origin: 'build', by: 'Ada', usageId, input: { conversations: CONVERSATIONS } })) as number;
}

beforeEach(async () => {
  db ??= await freshDb();
  await db.query('truncate agent.teams restart identity cascade');
  ({ teamId } = await createTestTeam(db, { accountId: ACCOUNT_ID }));
});
afterAll(async () => {
  await db?.end();
});

describe('runBuild', () => {
  it('drafts from the conversations it was given', async () => {
    const setId = await startBuild();
    const { brain, builds } = stubBrain();
    await runBuild(deps(brain), setId);
    const { set, changes } = (await getSet(db, teamId, setId))!;
    expect(set.status).toBe('ready');
    expect(changes).toHaveLength(1);
    expect(builds[0]).toMatchObject({ team_id: String(teamId), conversations: CONVERSATIONS });
    const cost = await db.query('select cost_usd::text as c from agent.usage where team_id = $1', [teamId]);
    expect(Number(cost.rows[0].c)).toBeCloseTo(0.5);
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
    expect(BUILD_FAILED).toBe("Magpie couldn't finish drafting your agent. Try again in a few minutes.");
    const usage = await db.query('select count(*)::int as n from agent.usage where team_id = $1', [teamId]);
    expect(usage.rows[0].n).toBe(1);
  });
});

describe('A build from end to end', () => {
  const COST = '0.71234';
  const CHANGES: ProposedChange[] = [
    good,
    { ...good, section: 'glossary', value: { term: 'SKU', meaning: 'A product code.' } },
    { ...good, section: 'tests', value: { question: 'Do you ship to Canada?', expected: 'Yes, in 5 days.' } },
  ];

  it('builds, keeps the whole set as drafts and counts what it cost', async () => {
    const stub = await startStubBrain({
      '/magpie/build': { changes: CHANGES, usage: [], cost_usd: COST, failed_sections: [] },
    });
    try {
      const setId = await startBuild();
      await runBuild(deps(createBrainClient(stub.url, 'brain-key')), setId);
      expect(stub.requests.map(({ method, path }) => `${method} ${path}`)).toEqual(['POST /magpie/build']);
      expect(stub.requests[0]).toMatchObject({ authorization: 'Bearer brain-key', body: { team_id: String(teamId), conversations: CONVERSATIONS } });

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
