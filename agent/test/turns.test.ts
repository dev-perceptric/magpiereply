import { beforeEach, describe, expect, it } from 'vitest';
import type { Db } from '../src/db.js';
import { conversationSpend, purgeTurns, recordTurn, type TurnRecord } from '../src/turns.js';
import { PURGE_TURNS_SCHEDULE, REFRESH_SCHEDULE } from '../src/queue.js';
import { createTestTeam, freshDb } from './helpers.js';

let db: Db;
let teamId: number;

function record(overrides: Partial<TurnRecord> = {}): TurnRecord {
  return {
    teamId,
    runId: null,
    conversationId: 55,
    inboxId: 3,
    channel: 'chat',
    engine: 'parlant',
    mode: 'draft',
    outcome: 'drafted',
    handoff: false,
    labels: ['billing'],
    costUsd: 0.01234,
    tokensIn: 100,
    tokensOut: 20,
    seconds: 3.5,
    reply: 'Hi there',
    customerMessage: 'Charged twice',
    matched: [{ id: 'g1', title: 'Refunds', kind: 'policy', method: 'quick', selected: true, rationale: 'asked about a charge' }],
    tools: [{ name: 'orders', arguments: { id: 1 }, result: { ok: true }, refused: false }],
    sources: [{ id: 's1', title: 'Billing', url: null }],
    check: { passed: true, unsupported: [] },
    usage: [{ model: 'm', input_tokens: 100, cached_input_tokens: 0, output_tokens: 20, cost_usd: '0.01234' }],
    ...overrides,
  };
}

beforeEach(async () => {
  db = await freshDb();
  teamId = (await createTestTeam(db)).teamId;
});

describe('turns', () => {
  it('saves a turn and reads it back', async () => {
    const runId = Number((await db.query('insert into agent.runs (team_id, conversation_id) values ($1, 55) returning id', [teamId])).rows[0].id);
    const id = await recordTurn(db, record({ runId }));
    expect(id).toBeGreaterThan(0);
    const row = (await db.query('select * from agent.turns where id = $1', [id])).rows[0];
    expect(row).toMatchObject({
      team_id: String(teamId),
      conversation_id: '55',
      inbox_id: '3',
      channel: 'chat',
      engine: 'parlant',
      mode: 'draft',
      outcome: 'drafted',
      handoff: false,
      labels: ['billing'],
      cost_usd: '0.01234',
      tokens_in: 100,
      tokens_out: 20,
      seconds: '3.50',
      reply: 'Hi there',
      customer_message: 'Charged twice',
      check: { passed: true, unsupported: [] },
      run_id: String(runId),
    });
    expect(row.tools[0]).not.toHaveProperty('truncated');
    await db.query('delete from agent.runs where id = $1', [runId]);
    expect((await db.query('select run_id from agent.turns where id = $1', [id])).rows[0].run_id).toBeNull();
    const noCheck = await recordTurn(db, record({ check: null }));
    expect((await db.query('select "check" from agent.turns where id = $1', [noCheck])).rows[0].check).toBeNull();
    expect(row.matched[0].title).toBe('Refunds');
    expect(row.tools[0].name).toBe('orders');
    expect(row.sources[0].id).toBe('s1');
    expect(row.usage[0].model).toBe('m');
  });

  it('cuts long tool results', async () => {
    const id = await recordTurn(db, record({ tools: [{ name: 'orders', arguments: {}, result: { text: 'x'.repeat(10000) }, refused: false }] }));
    const row = (await db.query('select tools from agent.turns where id = $1', [id])).rows[0];
    const tool = row.tools[0];
    expect(tool.truncated).toBe(true);
    expect(JSON.stringify(tool.result).length).toBeLessThanOrEqual(2000);
  });

  it('cuts long replies and matched lists', async () => {
    const matched = Array.from({ length: 150 }, (_, i) => ({ id: String(i), title: 't', kind: 'policy' as const, method: 'quick' as const, selected: false, rationale: '' }));
    const id = await recordTurn(db, record({ reply: 'a'.repeat(5000), customerMessage: 'b'.repeat(5000), matched }));
    const row = (await db.query('select reply, customer_message, matched from agent.turns where id = $1', [id])).rows[0];
    expect(row.reply).toHaveLength(4000);
    expect(row.customer_message).toHaveLength(4000);
    expect(row.matched).toHaveLength(100);
  });

  it('cuts each matched title and rationale at 500 characters, never inside an emoji', async () => {
    const long = `${'r'.repeat(499)}😀😀`;
    const matched = [{ id: 'g1', title: 't'.repeat(900), kind: 'policy' as const, method: 'model' as const, selected: true, rationale: long }];
    const id = await recordTurn(db, record({ matched }));
    const row = (await db.query('select matched from agent.turns where id = $1', [id])).rows[0];
    expect(row.matched[0].title).toBe('t'.repeat(500));
    expect(row.matched[0].rationale).toBe(`${'r'.repeat(499)}😀`);
    expect(row.matched[0]).toMatchObject({ id: 'g1', kind: 'policy', method: 'model', selected: true });
  });

  it('keeps a null rationale', async () => {
    const id = await recordTurn(db, record({ matched: [{ id: null, title: 'Core', kind: 'core', method: 'prompt', selected: true, rationale: null }] }));
    const row = (await db.query('select matched from agent.turns where id = $1', [id])).rows[0];
    expect(row.matched[0].rationale).toBeNull();
  });

  it('never throws', async () => {
    expect(await recordTurn(db, record({ teamId: 999999 }))).toBe(0);
  });

  it("sums a conversation's spend", async () => {
    await db.query('insert into agent.runs (team_id, conversation_id, cost_usd) values ($1, 55, 0.5), ($1, 55, 0.25), ($1, 56, 9)', [teamId]);
    expect(await conversationSpend(db, teamId, 55)).toBeCloseTo(0.75);
    expect(await conversationSpend(db, teamId, 77)).toBe(0);
  });

  it('cuts long tool arguments', async () => {
    const id = await recordTurn(db, record({ tools: [{ name: 'orders', arguments: { q: 'x'.repeat(10000) }, result: {}, refused: false }] }));
    const tool = (await db.query('select tools from agent.turns where id = $1', [id])).rows[0].tools[0];
    expect(tool.truncated).toBe(true);
    expect(JSON.stringify(tool.arguments).length).toBeLessThanOrEqual(2000);
  });

  it('saves emoji cut at any offset and strips NUL characters', async () => {
    for (const pad of ['', 'a']) {
      const id = await recordTurn(db, record({ tools: [{ name: 'orders', arguments: {}, result: { t: pad + '😀'.repeat(3000) }, refused: false }], reply: pad + '😀'.repeat(5000) }));
      expect(id).toBeGreaterThan(0);
      const row = (await db.query('select reply, tools from agent.turns where id = $1', [id])).rows[0];
      expect(row.tools[0].truncated).toBe(true);
      expect(Array.from(row.reply)).toHaveLength(4000);
    }
    const id = await recordTurn(
      db,
      record({
        customerMessage: 'hi\u0000there \ud83d',
        labels: ['a\u0000b'],
        tools: [{ name: 'o', arguments: { 'k\u0000': 'v\u0000w' }, result: 'r\u0000', refused: false }],
      }),
    );
    expect(id).toBeGreaterThan(0);
    const row = (await db.query('select customer_message, labels, tools from agent.turns where id = $1', [id])).rows[0];
    expect(row.customer_message).toBe('hithere ');
    expect(row.labels).toEqual(['ab']);
    expect(row.tools[0].arguments).toEqual({ k: 'vw' });
  });

  it('purges turns older than 180 days, in several batches', async () => {
    const old: number[] = [];
    for (let i = 0; i < 4; i += 1) old.push(await recordTurn(db, record({ conversationId: i + 1 })));
    const recent = await recordTurn(db, record({ conversationId: 9 }));
    await db.query("update agent.turns set created_at = now() - interval '181 days' where id = any($1)", [old]);
    await db.query("update agent.turns set created_at = now() - interval '179 days' where id = $1", [recent]);
    expect(await purgeTurns(db, 180, 3)).toBe(4);
    const left = (await db.query('select id from agent.turns')).rows;
    expect(left.map(r => Number(r.id))).toEqual([recent]);
  });

  it('refuses a purge batch that is not a positive whole number', async () => {
    await recordTurn(db, record());
    for (const batch of [0, -5, 1.5]) await expect(purgeTurns(db, 180, batch)).rejects.toThrow(RangeError);
    expect((await db.query('select count(*)::int as n from agent.turns')).rows[0].n).toBe(1);
  });

  it('finds old turns through an index on their age', async () => {
    const client = await db.connect();
    try {
      // The test table is tiny, so the planner would read it whole, walk the id index in order, or fall back to scanning
      // the team index by its second column. With all three ruled out (and rolled back), the plan shows the purge's
      // filter has an index to seek.
      await client.query('begin');
      await client.query('set local enable_seqscan = off');
      await client.query('set local enable_indexscan = off');
      await client.query('drop index agent.turns_team_created_idx');
      const plan = await client.query(
        'explain select id from agent.turns where created_at < now() - make_interval(days => 180) order by id limit 5000',
      );
      expect(plan.rows.map(row => row['QUERY PLAN']).join('\n')).toContain('turns_created_brin_idx');
    } finally {
      await client.query('rollback');
      client.release();
    }
  });

  it('purges at a different minute from the website refresh', () => {
    expect(PURGE_TURNS_SCHEDULE.split(' ')[0]).not.toBe(REFRESH_SCHEDULE.split(' ')[0]);
  });
});
