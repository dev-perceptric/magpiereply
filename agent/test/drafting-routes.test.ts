import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Db } from '../src/db.js';
import { AI_REQUESTS_PER_MONTH, limitMessage } from '../src/drafting/limits.js';
import { createSet, getSet, saveProposals } from '../src/drafting/store.js';
import type { ChangeSource, ProposedChange } from '../src/drafting/types.js';
import { saveSection } from '../src/train/sections.js';
import { getSection } from '../src/train/sections.js';
import { createTestTeam, freshDb, internalApp, internalCall, POLICY_DEFAULTS } from './helpers.js';

let db: Db;
let teamId: number;
const ACCOUNT_ID = 4;
const BASE = `/internal/accounts/${ACCOUNT_ID}/ai`;
const ACCEPTED = 202;
const NOT_FOUND = 404;
const CONFLICT = 409;
const INVALID = 422;
const TOO_MANY = 429;
const UNAVAILABLE = 503;
const BRAIN_CONVERSATION_CAP = 40;

const SOURCE: ChangeSource = { kind: 'request', title: 'Ask AI', url: null, conversation_id: null, turn_id: null };
const POLICY = { id: 'p1', category: 'other' as const, title: 'Refund window', text: 'Refunds within 30 days.', enabled: true, ...POLICY_DEFAULTS };
const change = (overrides: Partial<ProposedChange> = {}): ProposedChange => ({
  section: 'guidance',
  op: 'add',
  item_id: null,
  value: { category: 'other', title: 'Shipping', text: 'We ship in 2 days.' },
  reason: 'Asked for it.',
  sources: [SOURCE],
  conflicts_with: [],
  ...overrides,
});

const enqueueDraft = vi.fn(async (_setId: number) => undefined);
const app = (extra: Record<string, unknown> = {}) => internalApp(db, { enqueueDraft, ...extra });
const call = (path: string, method: string, body?: unknown, extra: Record<string, unknown> = {}) =>
  app(extra).request(`${BASE}${path}`, internalCall(method, body));
const json = async (response: Response) => (await response.json()) as Record<string, any>;

async function propose(proposals: ProposedChange[]) {
  const setId = (await createSet(db, teamId, { origin: 'ask', by: 'Ada' })) as number;
  await saveProposals(db, teamId, setId, 'ask', proposals);
  return { setId, ids: (await getSet(db, teamId, setId))!.changes.map(item => item.id) };
}

const insertTurn = (team: number, conversationId = 55) =>
  db.query(
    `insert into agent.turns (team_id, conversation_id, channel, engine, mode, outcome, reply, customer_message, matched, tools, sources, "check")
     values ($1, $2, 'chat', 'magpie', 'auto', 'solved', 'Sure, refunded.', 'I want my money back', $3::jsonb, $4::jsonb, $5::jsonb, $6::jsonb) returning id`,
    [
      team,
      conversationId,
      JSON.stringify([{ id: 'p1', title: 'Refund window', kind: 'policy', method: 'quick', selected: true, rationale: null }]),
      JSON.stringify([{ name: 'list_recent_charges', arguments: {}, result: {}, refused: false }]),
      JSON.stringify([{ id: '1', title: 'Refunds', url: null }]),
      JSON.stringify({ passed: false, unsupported: ['Refunds take 2 days'] }),
    ],
  ).then(result => Number(result.rows[0].id));

beforeEach(async () => {
  db ??= await freshDb();
  await db.query('truncate agent.teams restart identity cascade');
  ({ teamId } = await createTestTeam(db, { accountId: ACCOUNT_ID }));
  await saveSection(db, teamId, 'guidance', { items: [POLICY] }, null);
  enqueueDraft.mockClear();
});
afterAll(async () => {
  await db?.end();
});

describe('POST /ask', () => {
  it('answers before the brain does', async () => {
    const response = await call('/ask', 'POST', { request: 'Add a shipping policy', page: null, turn_id: null, by: 'Ada' });
    expect(response.status).toBe(ACCEPTED);
    const { set } = await json(response);
    expect(set).toMatchObject({ origin: 'ask', status: 'working', request: 'Add a shipping policy', created_by: 'Ada' });
    expect(enqueueDraft).toHaveBeenCalledExactlyOnceWith(set.id);
    const usage = await db.query("select kind from agent.usage where team_id = $1", [teamId]);
    expect(usage.rows).toEqual([{ kind: 'ask' }]);
  });

  it('refuses words over 1,000 characters', async () => {
    const response = await call('/ask', 'POST', { request: 'x'.repeat(1001), page: null, turn_id: null, by: 'Ada' });
    expect(response.status).toBe(INVALID);
    expect(enqueueDraft).not.toHaveBeenCalled();
  });

  it('refuses a page AI may not change', async () => {
    expect((await call('/ask', 'POST', { request: 'Hi', page: 'tools', turn_id: null, by: 'Ada' })).status).toBe(INVALID);
  });

  it('loads the turn for Fix this', async () => {
    const turnId = await insertTurn(teamId);
    const response = await call('/ask', 'POST', { request: 'Fix this', page: null, turn_id: turnId, by: 'Ada' });
    expect(response.status).toBe(ACCEPTED);
    expect((await json(response)).set.turn_id).toBe(turnId);
  });

  it('refuses another team\'s turn', async () => {
    const other = await createTestTeam(db, { accountId: 9 });
    const turnId = await insertTurn(other.teamId);
    const response = await call('/ask', 'POST', { request: 'Fix this', page: null, turn_id: turnId, by: 'Ada' });
    expect(response.status).toBe(NOT_FOUND);
    expect(enqueueDraft).not.toHaveBeenCalled();
    expect((await db.query('select 1 from agent.usage where team_id = $1', [teamId])).rowCount).toBe(0);
  });

  it('refuses the 101st request with the limit sentence', async () => {
    await db.query('insert into agent.usage (team_id, kind) select $1, $2 from generate_series(1, $3)', [teamId, 'draft', AI_REQUESTS_PER_MONTH]);
    const response = await call('/ask', 'POST', { request: 'Hi', page: null, turn_id: null, by: 'Ada' });
    expect(response.status).toBe(TOO_MANY);
    const now = new Date();
    const resetsOn = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1)).toISOString().slice(0, 10);
    expect((await json(response)).error).toBe(limitMessage('limit', 'ask', resetsOn));
  });

  it('refuses when the spend cap is reached', async () => {
    await db.query('update agent.teams set monthly_cap_usd = 1 where id = $1', [teamId]);
    await db.query("insert into agent.usage (team_id, kind, cost_usd) values ($1, 'preview', 2)", [teamId]);
    const response = await call('/ask', 'POST', { request: 'Hi', page: null, turn_id: null, by: 'Ada' });
    expect(response.status).toBe(TOO_MANY);
    expect((await json(response)).error).toBe(limitMessage('cap', 'ask', ''));
  });

  it('answers 503 without a queue', async () => {
    const response = await internalApp(db).request(`${BASE}/ask`, internalCall('POST', { request: 'Hi', page: null, turn_id: null, by: 'Ada' }));
    expect(response.status).toBe(UNAVAILABLE);
  });

  it('answers 404 for an account that is not connected', async () => {
    const response = await app().request('/internal/accounts/77/ai/ask', internalCall('POST', { request: 'Hi', page: null, turn_id: null, by: 'Ada' }));
    expect(response.status).toBe(NOT_FOUND);
  });
});

describe('with no brain configured', () => {
  it('answers 503 to ask, draft and builds and reserves nothing', async () => {
    const bare = internalApp(db);
    const send = (path: string, body: unknown) => bare.request(`${BASE}${path}`, internalCall('POST', body));
    expect((await send('/ask', { request: 'Hi', page: null, turn_id: null, by: 'Ada' })).status).toBe(UNAVAILABLE);
    expect((await send('/draft', { section: 'guidance', instructions: '', conversations: [], by: 'Ada' })).status).toBe(UNAVAILABLE);
    expect((await send('/builds', { conversations: [], by: 'Ada' })).status).toBe(UNAVAILABLE);
    expect((await db.query('select 1 from agent.usage where team_id = $1', [teamId])).rowCount).toBe(0);
    expect((await db.query('select 1 from agent.change_sets where team_id = $1', [teamId])).rowCount).toBe(0);
  });
});

describe('POST /draft', () => {
  const conversation = (id: number) => ({ id, messages: [{ role: 'customer', content: `Question ${id}` }] });

  it('stores its conversations on the set until the job ends', async () => {
    const response = await call('/draft', 'POST', {
      section: 'guidance',
      instructions: 'Focus on shipping',
      conversations: [conversation(1), conversation(2)],
      by: 'Ada',
    });
    expect(response.status).toBe(ACCEPTED);
    const { set } = await json(response);
    expect(set).toMatchObject({ origin: 'draft', section: 'guidance', request: 'Focus on shipping', status: 'working' });
    const stored = await db.query('select input from agent.change_sets where id = $1', [set.id]);
    expect(stored.rows[0].input.conversations.map((item: { id: number }) => item.id)).toEqual([1, 2]);
    expect(enqueueDraft).toHaveBeenCalledExactlyOnceWith(set.id);
  });

  it('keeps only the newest 40 conversations', async () => {
    const conversations = Array.from({ length: 60 }, (_, index) => conversation(index + 1));
    const { set } = await json(await call('/draft', 'POST', { section: 'glossary', instructions: '', conversations, by: 'Ada' }));
    const stored = await db.query('select input from agent.change_sets where id = $1', [set.id]);
    const ids = stored.rows[0].input.conversations.map((item: { id: number }) => item.id);
    expect(ids).toHaveLength(BRAIN_CONVERSATION_CAP);
    expect(Math.min(...ids)).toBe(21);
  });

  it('refuses a section Draft with AI does not cover', async () => {
    expect((await call('/draft', 'POST', { section: 'basics', instructions: '', conversations: [], by: 'Ada' })).status).toBe(INVALID);
    expect((await call('/draft', 'POST', { section: 'tools', instructions: '', conversations: [], by: 'Ada' })).status).toBe(INVALID);
  });

  it('refuses notes over 1,000 characters', async () => {
    expect((await call('/draft', 'POST', { section: 'guidance', instructions: 'x'.repeat(1001), conversations: [], by: 'Ada' })).status).toBe(INVALID);
  });

  it('answers 503 without a queue', async () => {
    const response = await internalApp(db).request(`${BASE}/draft`, internalCall('POST', { section: 'guidance', instructions: '', conversations: [], by: 'Ada' }));
    expect(response.status).toBe(UNAVAILABLE);
  });
});

describe('sets, keep, drop and usage', () => {
  it('lists and shows sets', async () => {
    const { setId } = await propose([change()]);
    const list = await json(await call('/sets', 'GET'));
    expect(list.sets.map((set: { id: number }) => set.id)).toEqual([setId]);
    const shown = await json(await call(`/sets/${setId}`, 'GET'));
    expect(shown.changes).toHaveLength(1);
    expect((await call('/sets/9999', 'GET')).status).toBe(NOT_FOUND);
  });

  it('keeps and drops through the routes', async () => {
    const { setId, ids } = await propose([change(), change({ value: { category: 'other', title: 'Returns', text: 'Returns in 14 days.' } })]);
    const kept = await call(`/changes/${ids[0]}/keep`, 'POST', { section: 'guidance', by: 'Ada' });
    expect(kept.status).toBe(200);
    const body = await json(kept);
    expect(body.set.id).toBe(setId);
    expect(body.changes.map((item: { status: string }) => item.status)).toEqual(['kept', 'pending']);
    expect((await getSection(db, teamId, 'draft', 'guidance')).value.items.map(item => item.title)).toEqual(['Refund window', 'Shipping']);

    const dropped = await json(await call(`/changes/${ids[1]}/drop`, 'POST', { by: 'Ada' }));
    expect(dropped.changes.map((item: { status: string }) => item.status)).toEqual(['kept', 'dropped']);
  });

  it('keeps an edited value', async () => {
    const { ids } = await propose([change()]);
    const edited = { ...POLICY_DEFAULTS, category: 'other', title: 'Shipping', text: 'We ship in 3 days.', enabled: true };
    const response = await call(`/changes/${ids[0]}/keep`, 'POST', { section: 'guidance', value: edited, by: 'Ada' });
    expect(response.status).toBe(200);
    expect((await getSection(db, teamId, 'draft', 'guidance')).value.items.at(-1)!.text).toBe('We ship in 3 days.');
  });

  it('keep refuses a value for another section', async () => {
    const { ids } = await propose([change()]);
    const response = await call(`/changes/${ids[0]}/keep`, 'POST', { section: 'observations', value: { title: 'x' }, by: 'Ada' });
    expect(response.status).toBe(INVALID);
  });

  it('answers 404 for a missing change and 409 for one already handled', async () => {
    const { ids } = await propose([change()]);
    expect((await call('/changes/9999/keep', 'POST', { section: 'guidance', by: 'Ada' })).status).toBe(NOT_FOUND);
    expect((await call('/changes/9999/drop', 'POST', { by: 'Ada' })).status).toBe(NOT_FOUND);
    expect((await call(`/changes/${ids[0]}/drop`, 'POST', { by: 'Ada' })).status).toBe(200);
    expect((await call(`/changes/${ids[0]}/drop`, 'POST', { by: 'Ada' })).status).toBe(CONFLICT);
    expect((await call(`/changes/${ids[0]}/keep`, 'POST', { section: 'guidance', by: 'Ada' })).status).toBe(CONFLICT);
  });

  it('answers 409 when the item changed since the draft was made', async () => {
    const { ids } = await propose([change({ op: 'update', item_id: 'p1', value: { text: 'Refunds within 60 days.' } })]);
    const draft = await getSection(db, teamId, 'draft', 'guidance');
    await saveSection(db, teamId, 'guidance', { items: [{ ...POLICY, text: 'Changed by a teammate.' }] }, draft.updatedAt);
    const response = await call(`/changes/${ids[0]}/keep`, 'POST', { section: 'guidance', by: 'Ada' });
    expect(response.status).toBe(CONFLICT);
    expect((await json(response)).error).toContain('changed after the draft was made');
  });

  it('keep all reports what failed', async () => {
    const { setId } = await propose([change(), change({ value: { category: 'other', title: 'Returns', text: 'Returns in 14 days.' } })]);
    const body = await json(await call(`/sets/${setId}/keep`, 'POST', { by: 'Ada' }));
    expect(body).toMatchObject({ kept: 2, failed: [] });
    expect(body.changes.map((item: { status: string }) => item.status)).toEqual(['kept', 'kept']);
  });

  it('keep all keeps the rest and names the change that failed', async () => {
    const { setId, ids } = await propose([
      change({ op: 'update', item_id: 'p1', value: { text: 'Refunds within 60 days.' } }),
      change(),
    ]);
    const draft = await getSection(db, teamId, 'draft', 'guidance');
    await saveSection(db, teamId, 'guidance', { items: [{ ...POLICY, text: 'Changed by a teammate.' }] }, draft.updatedAt);
    const body = await json(await call(`/sets/${setId}/keep`, 'POST', { by: 'Ada' }));
    expect(body.kept).toBe(1);
    expect(body.failed).toEqual([{ id: ids[0], error: 'This changed after the draft was made. Drop it, or ask again.' }]);
    expect(body.changes.map((item: { status: string }) => item.status)).toEqual(['pending', 'kept']);
    const titles = (await getSection(db, teamId, 'draft', 'guidance')).value.items.map(item => `${item.title}: ${item.text}`);
    expect(titles).toEqual(['Refund window: Changed by a teammate.', 'Shipping: We ship in 2 days.']);
  });

  it('drop all drops what is pending', async () => {
    const { setId } = await propose([change(), change({ value: { category: 'other', title: 'Returns', text: 'Returns in 14 days.' } })]);
    const body = await json(await call(`/sets/${setId}/drop`, 'POST', { by: 'Ada' }));
    expect(body.dropped).toBe(2);
    expect(body.set.counts).toEqual({ pending: 0, kept: 0, dropped: 2 });
  });

  it('answers 404 for a missing set', async () => {
    expect((await call('/sets/9999/keep', 'POST', { by: 'Ada' })).status).toBe(NOT_FOUND);
    expect((await call('/sets/9999/drop', 'POST', { by: 'Ada' })).status).toBe(NOT_FOUND);
  });

  it('answers 404 for another team\'s change or set', async () => {
    const other = await createTestTeam(db, { accountId: 9 });
    const otherSet = (await createSet(db, other.teamId, { origin: 'ask', by: 'Bo' })) as number;
    await saveProposals(db, other.teamId, otherSet, 'ask', [change()]);
    const otherChange = (await getSet(db, other.teamId, otherSet))!.changes[0]!.id;
    expect((await call(`/changes/${otherChange}/keep`, 'POST', { section: 'guidance', by: 'Ada' })).status).toBe(NOT_FOUND);
    expect((await call(`/changes/${otherChange}/drop`, 'POST', { by: 'Ada' })).status).toBe(NOT_FOUND);
    expect((await call(`/sets/${otherSet}/keep`, 'POST', { by: 'Ada' })).status).toBe(NOT_FOUND);
    expect((await call(`/sets/${otherSet}`, 'GET')).status).toBe(NOT_FOUND);
  });

  it('usage answers what is left', async () => {
    await db.query("insert into agent.usage (team_id, kind) values ($1, 'ask'), ($1, 'draft'), ($1, 'build')", [teamId]);
    const body = await json(await call('/usage', 'GET'));
    expect(body).toMatchObject({ requests_used: 2, requests_limit: 100, builds_used: 1, builds_limit: 3 });
    expect(body.resets_on).toMatch(/^\d{4}-\d{2}-01$/);
  });
});
