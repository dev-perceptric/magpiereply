import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import type { Db } from '../src/db.js';
import { recordTurn, type TurnRecord } from '../src/turns.js';
import { createTestTeam, freshDb, internalApp, internalCall } from './helpers.js';

let db: Db;
let teamId: number;

const get = (path: string, account = 1) => internalApp(db).request(`/internal/accounts/${account}/sessions${path}`, internalCall('GET'));

function turn(overrides: Partial<TurnRecord> = {}): TurnRecord {
  return {
    teamId,
    runId: null,
    conversationId: 1,
    inboxId: 3,
    channel: 'chat',
    engine: 'parlant',
    mode: 'auto',
    outcome: 'replied',
    handoff: false,
    labels: [],
    costUsd: 0.01,
    tokensIn: 1,
    tokensOut: 1,
    seconds: 1,
    reply: 'Hello',
    customerMessage: 'Hi',
    matched: [],
    tools: [],
    sources: [],
    check: null,
    usage: [],
    ...overrides,
  };
}

// Saves a turn, then moves its time so tests control the order.
async function save(minutesAgo: number, overrides: Partial<TurnRecord> = {}) {
  const id = await recordTurn(db, turn(overrides));
  await db.query("update agent.turns set created_at = now() - make_interval(mins => $1) where id = $2", [minutesAgo, id]);
}

beforeEach(async () => {
  db ??= await freshDb();
  await db.query('truncate agent.teams restart identity cascade');
  teamId = (await createTestTeam(db)).teamId;
});
afterAll(async () => {
  await db?.end();
});

describe('sessions', () => {
  it('lists sessions newest first', async () => {
    await save(30, { conversationId: 1, labels: ['a'], reply: 'old' });
    await save(20, { conversationId: 1, labels: ['b'], reply: 'first reply', costUsd: 0.02 });
    await save(10, { conversationId: 2, reply: 'newest' });
    await db.query('insert into agent.conversations (team_id, conversation_id, handed_off) values ($1, 1, true)', [teamId]);
    const body = (await (await get('')).json()) as any;
    expect(body.sessions.map((s: any) => s.conversation_id)).toEqual([2, 1]);
    expect(body.next_before).toBeNull();
    expect(body.sessions[1]).toMatchObject({ turns: 2, labels: ['a', 'b'], handoff: true, outcome: 'handed_off', last_reply: 'first reply', channel: 'chat', inbox_id: 3 });
    expect(body.sessions[1].cost_usd).toBe('0.03000');
    expect(body.sessions[0].outcome).toBe('open');
  });

  it('marks solved conversations', async () => {
    await save(5, { conversationId: 9 });
    await db.query('insert into agent.conversations (team_id, conversation_id, resolved_at, auto_replies) values ($1, 9, now(), 1)', [teamId]);
    const body = (await (await get('?outcome=solved')).json()) as any;
    expect(body.sessions.map((s: any) => s.conversation_id)).toEqual([9]);
    expect(body.sessions[0].outcome).toBe('solved');
    expect(((await (await get('?outcome=open')).json()) as any).sessions).toEqual([]);
  });

  it('combines filters and pages by last turn', async () => {
    for (let i = 1; i <= 60; i += 1) await save(i, { conversationId: i, channel: 'email', labels: ['vip'], handoff: true, costUsd: 1 });
    await save(1, { conversationId: 100, channel: 'chat', labels: ['vip'], handoff: true });
    await save(1, { conversationId: 101, channel: 'email', labels: ['other'], handoff: true });
    await save(1, { conversationId: 102, channel: 'email', labels: ['vip'], handoff: false });
    const query = 'channel=email&label=vip&handoff=true&min_cost=0.5';
    const first = (await (await get(`?${query}`)).json()) as any;
    expect(first.sessions).toHaveLength(50);
    expect(first.sessions[0].conversation_id).toBe(1);
    expect(first.next_before).toBe(first.sessions[49].last_at);
    const second = (await (await get(`?${query}&before=${encodeURIComponent(first.next_before)}`)).json()) as any;
    expect(second.sessions.map((s: any) => s.conversation_id)).toEqual([51, 52, 53, 54, 55, 56, 57, 58, 59, 60]);
    expect(second.next_before).toBeNull();
  });

  it('searches by words and by conversation id', async () => {
    await save(5, { conversationId: 11, customerMessage: 'Where is my refund?' });
    await save(4, { conversationId: 12, customerMessage: 'hi', reply: 'Your REFUND is on its way' });
    await save(3, { conversationId: 13, customerMessage: 'other', reply: '100% done' });
    const ids = async (q: string) => ((await (await get(`?q=${encodeURIComponent(q)}`)).json()) as any).sessions.map((s: any) => s.conversation_id);
    expect(await ids('refund')).toEqual([12, 11]);
    expect(await ids('13')).toEqual([13]);
    expect(await ids('%')).toEqual([13]);
  });

  it('shows one conversation\'s turns in order', async () => {
    await save(5, { conversationId: 7, customerMessage: 'one' });
    await save(4, { conversationId: 7, customerMessage: 'two', check: { passed: true, unsupported: [] } });
    await save(3, { conversationId: 8, customerMessage: 'elsewhere' });
    const response = await get('/7');
    const body = (await response.json()) as any;
    expect(response.status).toBe(200);
    expect(body.conversation_id).toBe(7);
    expect(body.turns.map((t: any) => t.customer_message)).toEqual(['one', 'two']);
    expect(body.turns[1]).toMatchObject({ check: { passed: true, unsupported: [] }, outcome: 'replied', cost_usd: '0.01000', seconds: 1, labels: [] });
    expect((await get('/999')).status).toBe(404);
  });

  it('keeps teams apart', async () => {
    const other = await createTestTeam(db, { accountId: 2, inboxId: 4 });
    await recordTurn(db, turn({ teamId: other.teamId, conversationId: 7, customerMessage: 'secret' }));
    await save(1, { conversationId: 8 });
    expect(((await (await get('?q=secret')).json()) as any).sessions).toEqual([]);
    expect(((await (await get('')).json()) as any).sessions.map((s: any) => s.conversation_id)).toEqual([8]);
    expect((await get('/7')).status).toBe(404);
    expect((await get('', 99)).status).toBe(404);
  });

  it('reaches every conversation that matches a word, across pages', async () => {
    // 130 conversations, 4 matching turns each (520 turns), more than the old 500 cap.
    for (let i = 1; i <= 130; i += 1) {
      for (let j = 0; j < 4; j += 1) await save(i, { conversationId: i, customerMessage: 'my zebra is late' });
    }
    await save(1, { conversationId: 999, customerMessage: 'unrelated' });
    const seen: number[] = [];
    let before = '';
    for (let page = 0; page < 5; page += 1) {
      const body = (await (await get(`?q=zebra${before}`)).json()) as any;
      seen.push(...body.sessions.map((s: any) => s.conversation_id));
      if (!body.next_before) break;
      before = `&before=${encodeURIComponent(body.next_before)}`;
    }
    expect(new Set(seen).size).toBe(130);
    expect(seen).toHaveLength(130);
  });

  it('keeps the newest 200 turns of a long conversation and says so', async () => {
    await db.query(
      `insert into agent.turns (team_id, conversation_id, channel, engine, mode, outcome, customer_message)
       select $1, 5, 'chat', 'parlant', 'auto', 'replied', 'm' || g from generate_series(1, 205) g`,
      [teamId],
    );
    const body = (await (await get('/5')).json()) as any;
    expect(body.truncated).toBe(true);
    expect(body.turns).toHaveLength(200);
    expect(body.turns[0].customer_message).toBe('m6');
    expect(body.turns[199].customer_message).toBe('m205');
    await save(1, { conversationId: 6 });
    expect(((await (await get('/6')).json()) as any).truncated).toBeUndefined();
  });

  it('shows a conversation whose only turn failed as open, without the error as its last reply', async () => {
    await save(5, { conversationId: 21, reply: 'Your order shipped.' });
    await save(4, { conversationId: 21, outcome: 'failed', engine: 'none', reply: 'brain turn failed with 502', costUsd: 0 });
    await save(3, { conversationId: 22, outcome: 'failed', engine: 'none', reply: 'brain turn failed with 502', costUsd: 0 });
    const open = (await (await get('?outcome=open')).json()) as any;
    expect(open.sessions.map((s: any) => [s.conversation_id, s.outcome, s.last_reply])).toEqual([
      [22, 'open', null],
      [21, 'open', 'Your order shipped.'],
    ]);
    expect(((await (await get('?outcome=handed_off')).json()) as any).sessions).toEqual([]);
    const detail = (await (await get('/22')).json()) as any;
    expect(detail.turns[0]).toMatchObject({ outcome: 'failed', reply: 'brain turn failed with 502', cost_usd: '0.00000' });
  });

  it('filters by a label up to 255 characters long', async () => {
    const label = 'l'.repeat(255);
    await save(2, { conversationId: 31, labels: [label] });
    const body = (await (await get(`?label=${label}`)).json()) as any;
    expect(body.sessions.map((s: any) => s.conversation_id)).toEqual([31]);
    expect((await get(`?label=${label}l`)).status).toBe(400);
  });

  it('refuses a 120-day range and bad values', async () => {
    const from = new Date(Date.now() - 120 * 86_400_000).toISOString();
    expect((await get(`?from=${encodeURIComponent(from)}`)).status).toBe(400);
    expect((await get('?channel=sms')).status).toBe(400);
    expect((await get('?min_cost=abc')).status).toBe(400);
    expect((await get('?before=yesterday')).status).toBe(400);
  });
});
