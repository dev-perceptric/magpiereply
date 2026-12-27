import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { BrainClient, BrainStaffStep } from '../src/brain.js';
import type { Db } from '../src/db.js';
import { reserveStaffUse, STAFF_USES_PER_MONTH } from '../src/staff.js';
import { setMonthlyCap } from '../src/trust.js';
import { answeringBrain, createTestTeam, freshDb, internalApp, internalCall } from './helpers.js';

let db: Db;
let teamId: number;
const ACCOUNT_ID = 4;
const STEP: BrainStaffStep = { answer: null, is_reply: false, sources: [], assistant: [{ type: 'tool_use' }], done: [], calls: [{ id: 't1', name: 'find_chats', input: {} }], cost_usd: '0.00400' };

const post = (path: string, body: unknown, extra: Partial<BrainClient> = {}) =>
  internalApp(db, { brain: answeringBrain({}, extra).brain }).request(`/internal/accounts/${ACCOUNT_ID}/staff${path}`, internalCall('POST', body));
const uses = async () => (await db.query("select id::int, cost_usd from agent.usage where team_id = $1 and kind = 'staff' order by id", [teamId])).rows;

beforeEach(async () => {
  db = await freshDb();
  ({ teamId } = await createTestTeam(db, { accountId: ACCOUNT_ID }));
});
afterAll(async () => db.end());

describe('the reply box helpers', () => {
  it('writes with the live settings and counts one use', async () => {
    const write = vi.fn(async () => ({ text: 'Thanks for your patience.', cost_usd: '0.00012' }));
    const answer = await post('/write', { operation: 'improve', text: 'thx for waiting' }, { write });
    expect(answer.status).toBe(200);
    expect(await answer.json()).toEqual({ text: 'Thanks for your patience.' });
    expect(write).toHaveBeenCalledWith(
      expect.objectContaining({ team_id: String(teamId), operation: 'improve', text: 'thx for waiting', change: null, train: expect.objectContaining({ name: 'Magpie' }) }),
    );
    expect(await uses()).toEqual([expect.objectContaining({ cost_usd: '0.00012' })]);
  });

  it('says when Claude did not answer, and keeps the use', async () => {
    const answer = await post('/write', { operation: 'improve', text: 'hi' });
    expect(answer.status).toBe(502);
    expect(((await answer.json()) as { error: string }).error).toContain('Try again');
    expect(await uses()).toHaveLength(1);
  });
});

describe('Ask Magpie', () => {
  it('counts one use for all the steps of an answer', async () => {
    const staffStep = vi.fn(async () => STEP);
    const first = (await (await post('/step', { usage_id: null, step: { person: 'Ada' } }, { staffStep })).json()) as { usage_id: number; calls: unknown[] };
    expect(first.calls).toHaveLength(1);
    expect(first).not.toHaveProperty('cost_usd');
    await post('/step', { usage_id: first.usage_id, step: { person: 'Ada' } }, { staffStep });
    expect(await uses()).toEqual([{ id: first.usage_id, cost_usd: '0.00800' }]);
  });

  it("can't be sent another team's settings or connections", async () => {
    const staffStep = vi.fn(async () => STEP);
    await post('/step', { usage_id: null, step: { person: 'Ada', team_id: '999', connections: [{ url: 'http://evil' }] } }, { staffStep });
    expect(staffStep).toHaveBeenCalledWith(expect.objectContaining({ team_id: String(teamId), connections: [], person: 'Ada' }));
  });
});

describe('the fair-use limit', () => {
  it('stops at the month of uses and comes back the next month', async () => {
    await db.query("insert into agent.usage (team_id, kind, created_at) select $1, 'staff', '2026-12-05' from generate_series(1, $2)", [teamId, STAFF_USES_PER_MONTH]);
    expect(await reserveStaffUse(db, teamId, new Date('2026-12-27'))).toEqual({ error: expect.stringContaining('2,000') });
    expect(await reserveStaffUse(db, teamId, new Date('2027-01-01'))).toEqual({ id: expect.any(Number) });
  });

  it('leaves the last fifth of the spending limit for customers', async () => {
    await setMonthlyCap(db, teamId, 10);
    await db.query("insert into agent.usage (team_id, kind, cost_usd) values ($1, 'quiet', 7.9)", [teamId]);
    expect(await reserveStaffUse(db, teamId)).toHaveProperty('id');
    await db.query("insert into agent.usage (team_id, kind, cost_usd) values ($1, 'quiet', 0.1)", [teamId]);
    const refused = await post('/write', { operation: 'improve', text: 'hi' });
    expect(refused.status).toBe(429);
    expect(((await refused.json()) as { error: string }).error).toContain('kept for customers');
  });
});
