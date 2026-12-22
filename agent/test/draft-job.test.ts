import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createBrainClient, type BrainAskRequest, type BrainClient, type BrainDraftRequest, type BrainDraftResult } from '../src/brain.js';
import type { Db } from '../src/db.js';
import { DRAFT_FAILED, runDraft } from '../src/jobs/draft.js';
import { reserveAiRequest } from '../src/drafting/limits.js';
import { createSet, getSet } from '../src/drafting/store.js';
import type { ChangeSource, ProposedChange } from '../src/drafting/types.js';
import { getSection, saveSection } from '../src/train/sections.js';
import { createTestTeam, freshDb, internalApp, internalCall, POLICY_DEFAULTS, startStubBrain } from './helpers.js';

let db: Db;
let teamId: number;

const SOURCE: ChangeSource = { kind: 'conversation', title: 'Conversation 7', url: null, conversation_id: 7, turn_id: null };
const POLICY = { id: 'p1', category: 'other' as const, title: 'Refund window', text: 'Refunds within 30 days.', enabled: true, ...POLICY_DEFAULTS };
const good: ProposedChange = {
  section: 'guidance',
  op: 'add',
  item_id: null,
  value: { category: 'other', title: 'Shipping', text: 'We ship in 2 days.' },
  reason: 'Customers ask.',
  sources: [SOURCE],
  conflicts_with: [],
};
const bad: ProposedChange = { ...good, section: 'tools' as never };
const COST = '0.01234';

function stubBrain(result: Partial<BrainDraftResult> | Error = {}) {
  const asks: BrainAskRequest[] = [];
  const drafts: BrainDraftRequest[] = [];
  const answer = async () => {
    if (result instanceof Error) throw result;
    return { changes: [good], usage: [], cost_usd: COST, ...result } as BrainDraftResult;
  };
  const brain = {
    ask: async (request: BrainAskRequest) => (asks.push(request), answer()),
    draft: async (request: BrainDraftRequest) => (drafts.push(request), answer()),
  } as unknown as BrainClient;
  return { brain, asks, drafts };
}

async function start(origin: 'ask' | 'draft', extra: Record<string, unknown> = {}) {
  const usageId = (await reserveAiRequest(db, teamId, origin)) as number;
  const setId = (await createSet(db, teamId, { origin, usageId, by: 'Ada', request: 'Add shipping', ...extra })) as number;
  return { setId, usageId };
}

const rawSet = async (setId: number) => (await db.query('select * from agent.change_sets where id = $1', [setId])).rows[0];
const costOf = async (usageId: number) => (await db.query('select cost_usd::text as c from agent.usage where id = $1', [usageId])).rows[0].c;

beforeEach(async () => {
  db ??= await freshDb();
  await db.query('truncate agent.teams restart identity cascade');
  ({ teamId } = await createTestTeam(db));
  await saveSection(db, teamId, 'guidance', { items: [POLICY] }, null);
});
afterAll(async () => {
  await db?.end();
});

describe('runDraft', () => {
  it('ask makes a draft and changes nothing', async () => {
    const before = JSON.stringify(await getSection(db, teamId, 'draft', 'guidance'));
    const { setId } = await start('ask', { section: 'guidance' });
    const { brain, asks } = stubBrain();
    await runDraft({ db, brain }, setId);
    expect(JSON.stringify(await getSection(db, teamId, 'draft', 'guidance'))).toBe(before);
    const { set, changes } = (await getSet(db, teamId, setId))!;
    expect(set.status).toBe('ready');
    expect(changes).toHaveLength(1);
    expect(changes[0]).toMatchObject({ status: 'pending', section: 'guidance', op: 'add' });
    expect(asks[0]).toMatchObject({ team_id: String(teamId), request: 'Add shipping', page: 'guidance', turn: null });
    expect(asks[0]!.train.guidance).toHaveLength(1);
  });

  it('draft saves changes with sources and counts the dropped', async () => {
    const conversations = [{ id: 7, messages: [{ role: 'customer' as const, content: 'Where is my order?' }] }];
    const { setId } = await start('draft', { section: 'guidance', input: { conversations } });
    const { brain, drafts } = stubBrain({ changes: [good, bad, { ...good, sources: [] }] });
    await runDraft({ db, brain }, setId);
    const { set, changes } = (await getSet(db, teamId, setId))!;
    expect(set).toMatchObject({ status: 'ready', dropped: 2 });
    expect(changes.map(item => item.sources)).toEqual([[SOURCE]]);
    expect(drafts[0]).toMatchObject({ team_id: String(teamId), section: 'guidance', instructions: 'Add shipping', conversations });
    expect((await rawSet(setId)).input).toBeNull();
  });

  it('sends at most 40 conversations, the newest', async () => {
    const conversations = Array.from({ length: 50 }, (_, index) => ({ id: index + 1, messages: [] }));
    const { setId } = await start('draft', { section: 'guidance', input: { conversations } });
    const { brain, drafts } = stubBrain();
    await runDraft({ db, brain }, setId);
    expect(drafts[0]!.conversations).toHaveLength(40);
    expect(Math.min(...drafts[0]!.conversations.map(item => item.id))).toBe(11);
  });

  it('loads the turn for Fix this', async () => {
    const turn = await db.query(
      `insert into agent.turns (team_id, conversation_id, channel, engine, mode, outcome, reply, customer_message)
       values ($1, 55, 'chat', 'magpie', 'auto', 'solved', 'Sure.', 'Refund please') returning id`,
      [teamId],
    );
    const turnId = Number(turn.rows[0].id);
    const { setId } = await start('ask', { turnId });
    const { brain, asks } = stubBrain();
    await runDraft({ db, brain }, setId);
    expect(asks[0]!.turn).toMatchObject({ id: turnId, conversation_id: 55, customer_message: 'Refund please', reply: 'Sure.', outcome: 'solved' });
  });

  it("the job saves the brain's cost on the reserved row", async () => {
    const { setId, usageId } = await start('ask');
    await runDraft({ db, brain: stubBrain().brain }, setId);
    expect(await costOf(usageId)).toBe(COST);
    expect((await getSet(db, teamId, setId))!.set.cost_usd).toBe(COST);
  });

  it('a failed brain call keeps the usage row and fails the set', async () => {
    const conversations = [{ id: 7, messages: [] }];
    const { setId, usageId } = await start('draft', { section: 'guidance', input: { conversations } });
    await runDraft({ db, brain: stubBrain(new Error('brain draft failed with 502')).brain }, setId);
    const { set, changes } = (await getSet(db, teamId, setId))!;
    expect(set).toMatchObject({ status: 'failed', error: DRAFT_FAILED });
    expect(DRAFT_FAILED).toBe("Magpie couldn't draft that. Try again in a moment.");
    expect(changes).toEqual([]);
    expect((await rawSet(setId)).input).toBeNull();
    expect((await db.query('select 1 from agent.usage where id = $1', [usageId])).rowCount).toBe(1);
  });

  it('a brain timeout fails the set the same way', async () => {
    const { setId } = await start('ask');
    const timeout = Object.assign(new Error('The operation was aborted due to timeout'), { name: 'TimeoutError' });
    await runDraft({ db, brain: stubBrain(timeout).brain }, setId);
    expect((await getSet(db, teamId, setId))!.set).toMatchObject({ status: 'failed', error: DRAFT_FAILED });
  });

  it('leaves a set that is already finished alone', async () => {
    const { setId } = await start('ask');
    const { brain, asks } = stubBrain();
    await runDraft({ db, brain }, setId);
    await runDraft({ db, brain }, setId);
    expect(asks).toHaveLength(1);
  });

  it('ignores a set that does not exist', async () => {
    await expect(runDraft({ db, brain: stubBrain().brain }, 9999)).resolves.toBeUndefined();
  });
});

describe('Ask AI from end to end', () => {
  it('answers 202 before the brain is asked, then the job finishes the set', async () => {
    const stub = await startStubBrain({ '/magpie/ask': { changes: [good], usage: [], cost_usd: COST } });
    try {
      const queued: number[] = [];
      const app = internalApp(db, { enqueueDraft: async setId => void queued.push(setId) });
      const response = await app.request('/internal/accounts/1/ai/ask', internalCall('POST', { request: 'Add shipping', page: 'guidance', turn_id: null, by: 'Ada' }));
      expect(response.status).toBe(202);
      const { set } = (await response.json()) as any;
      expect(set).toMatchObject({ status: 'working', origin: 'ask' });
      expect(queued).toEqual([set.id]);
      expect(stub.requests).toEqual([]);

      await runDraft({ db, brain: createBrainClient(stub.url, 'brain-key') }, set.id);
      expect(stub.requests).toHaveLength(1);
      expect(stub.requests[0]!.body).toMatchObject({ team_id: String(teamId), request: 'Add shipping', page: 'guidance', turn: null });
      const done = (await (await app.request(`/internal/accounts/1/ai/sets/${set.id}`, internalCall('GET'))).json()) as any;
      expect(done.set).toMatchObject({ status: 'ready', cost_usd: COST });
      expect(done.changes).toMatchObject([{ status: 'pending', section: 'guidance' }]);
      const usage = await db.query('select kind, cost_usd::text as cost from agent.usage where team_id = $1', [teamId]);
      expect(usage.rows).toEqual([{ kind: 'ask', cost: COST }]);
    } finally {
      await stub.stop();
    }
  });
});
