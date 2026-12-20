import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import type { Db } from '../src/db.js';
import { monthSpend } from '../src/trust.js';
import { recordTurn, type TurnRecord } from '../src/turns.js';
import { createTestTeam, freshDb, internalApp, internalCall } from './helpers.js';

let db: Db;
let teamId: number;

const get = (query = '', account = 1) => internalApp(db).request(`/internal/accounts/${account}/spend${query}`, internalCall('GET'));
const put = (path: string, body: unknown) => internalApp(db).request(`/internal/accounts/1/${path}`, internalCall('PUT', body));

function turn(overrides: Partial<TurnRecord> = {}): TurnRecord {
  return {
    teamId, runId: null, conversationId: 1, inboxId: 3, channel: 'chat', engine: 'parlant', mode: 'auto', outcome: 'replied',
    handoff: false, labels: [], costUsd: 0.01, tokensIn: 1, tokensOut: 1, seconds: 1, reply: 'Hello', customerMessage: 'Hi',
    matched: [], tools: [], sources: [], check: null, usage: [], ...overrides,
  };
}

async function save(daysAgo: number, overrides: Partial<TurnRecord> = {}) {
  const id = await recordTurn(db, turn(overrides));
  await db.query("update agent.turns set created_at = date_trunc('day', now() at time zone 'UTC') at time zone 'UTC' - make_interval(days => $1) + interval '1 hour' where id = $2", [daysAgo, id]);
}

beforeEach(async () => {
  db ??= await freshDb();
  await db.query('truncate agent.teams restart identity cascade');
  teamId = (await createTestTeam(db)).teamId;
});
afterAll(async () => {
  await db?.end();
});

describe('spend report', () => {
  it('adds up spend by day and channel', async () => {
    await save(1, { costUsd: 0.1 });
    await save(1, { costUsd: 0.2, channel: 'email' });
    await save(0, { costUsd: 0.5 });
    const body = (await (await get('?days=7')).json()) as any;
    const day = (n: number) => new Date(Date.now() - n * 86_400_000).toISOString().slice(0, 10);
    expect(Number(body.days.find((d: any) => d.date === day(1)).cost_usd)).toBeCloseTo(0.3);
    expect(Number(body.days.find((d: any) => d.date === day(0)).cost_usd)).toBeCloseTo(0.5);
    const by = Object.fromEntries(body.channels.map((c: any) => [c.channel, Number(c.cost_usd)]));
    expect(by.chat).toBeCloseTo(0.6);
    expect(by.email).toBeCloseTo(0.2);
  });

  it('zero-fills empty days', async () => {
    await save(2, { costUsd: 0.1 });
    for (const n of [7, 30, 90]) {
      const body = (await (await get(`?days=${n}`)).json()) as any;
      expect(body.days).toHaveLength(n);
      expect(body.days.at(-1).date).toBe(new Date().toISOString().slice(0, 10));
    }
    const body = (await (await get()).json()) as any;
    expect(body.days).toHaveLength(30);
    expect(body.days.filter((d: any) => Number(d.cost_usd) === 0)).toHaveLength(29);
  });

  it('refuses a bad days value and an unknown account', async () => {
    expect((await get('?days=5')).status).toBe(400);
    expect((await get('', 99)).status).toBe(404);
  });

  it('lists the ten costliest conversations', async () => {
    for (let i = 1; i <= 12; i++) await save(0, { conversationId: i, costUsd: i / 100 });
    await save(0, { conversationId: 12, costUsd: 0.5 });
    const body = (await (await get()).json()) as any;
    expect(body.top_conversations).toHaveLength(10);
    expect(body.top_conversations[0]).toMatchObject({ conversation_id: 12, turns: 2 });
    expect(Number(body.top_conversations[0].cost_usd)).toBeCloseTo(0.62);
    expect(body.top_conversations.map((c: any) => c.conversation_id)).not.toContain(1);
  });

  it('month total matches monthSpend', async () => {
    await save(0, { costUsd: 0.25 });
    await db.query('insert into agent.eval_runs (team_id, cost_usd) values ($1, 0.4)', [teamId]);
    await db.query("insert into agent.usage (team_id, kind, cost_usd) values ($1, 'preview', 0.05)", [teamId]);
    await db.query('update agent.teams set conversation_cap_usd = 2.5 where id = $1', [teamId]);
    const body = (await (await get()).json()) as any;
    expect(Number(body.other.tests_usd)).toBeCloseTo(0.4);
    expect(Number(body.other.preview_usd)).toBeCloseTo(0.05);
    expect(body.month.cost_usd).toBeCloseTo(await monthSpend(db, teamId));
    expect(body.month.cap_usd).toBeGreaterThan(0);
    expect(body.month.cap_reached).toBe(false);
    expect(Number(body.conversation_cap_usd)).toBe(2.5);
  });

  it('does not count another team', async () => {
    const other = await createTestTeam(db, { accountId: 2, inboxId: 9 });
    await recordTurn(db, turn({ teamId: other.teamId, costUsd: 5 }));
    const body = (await (await get()).json()) as any;
    expect(body.top_conversations).toEqual([]);
    expect(body.conversation_cap_usd).toBeNull();
  });
});

describe('caps', () => {
  const caps = async () => (await db.query('select monthly_cap_usd, conversation_cap_usd from agent.teams where id = $1', [teamId])).rows[0];

  it('sets both caps', async () => {
    const res = await put('caps', { monthly_cap_usd: 40, conversation_cap_usd: 1.5 });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ monthly_cap_usd: 40, conversation_cap_usd: 1.5 });
    expect(Number((await caps()).conversation_cap_usd)).toBe(1.5);
  });

  it('clears the conversation cap with null', async () => {
    await put('caps', { monthly_cap_usd: 40, conversation_cap_usd: 1.5 });
    const res = await put('caps', { monthly_cap_usd: 40, conversation_cap_usd: null });
    expect(await res.json()).toEqual({ monthly_cap_usd: 40, conversation_cap_usd: null });
    expect((await caps()).conversation_cap_usd).toBeNull();
  });

  it('refuses a negative cap', async () => {
    expect((await put('caps', { monthly_cap_usd: -1, conversation_cap_usd: null })).status).toBe(422);
    expect((await put('caps', { monthly_cap_usd: 5, conversation_cap_usd: 0 })).status).toBe(422);
    expect((await put('caps', { monthly_cap_usd: 5 })).status).toBe(422);
  });

  it('the old cap route still works', async () => {
    await put('caps', { monthly_cap_usd: 40, conversation_cap_usd: 1.5 });
    const res = await put('cap', { monthly_cap_usd: 12 });
    expect(await res.json()).toEqual({ monthly_cap_usd: 12 });
    const row = await caps();
    expect(Number(row.monthly_cap_usd)).toBe(12);
    expect(Number(row.conversation_cap_usd)).toBe(1.5);
  });
});
