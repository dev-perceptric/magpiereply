import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { BrainClient } from '../src/brain.js';
import type { Db } from '../src/db.js';
import { rememberedFacts, type AppContact } from '../src/train/customer-data.js';
import { setFlag, setMonthlyCap } from '../src/trust.js';
import { answeringBrain, createTestTeam, freshDb, internalApp, internalCall } from './helpers.js';

let db: Db;
let teamId: number;
const ACCOUNT_ID = 4;
const BODY = { history: [{ role: 'customer', content: 'We moved to Pro' }], known: [{ id: 7, content: 'Uses the Starter plan' }] };
const FOUND = { memories: [{ content: 'Uses the Pro plan', replaces: 7 }], cost_usd: '0.00012' };

const post = (body: unknown, extra: Partial<BrainClient> = {}) =>
  internalApp(db, { brain: answeringBrain({}, extra).brain }).request(`/internal/accounts/${ACCOUNT_ID}/chats/memories`, internalCall('POST', body));
const costs = async () => (await db.query("select cost_usd from agent.usage where team_id = $1 and kind = 'memory'", [teamId])).rows;

beforeEach(async () => {
  db = await freshDb();
  ({ teamId } = await createTestTeam(db, { accountId: ACCOUNT_ID }));
});
afterAll(async () => db.end());

describe('what to remember after a chat', () => {
  it('asks the brain, saves only the cost and gives the facts back', async () => {
    const memories = vi.fn(async () => FOUND);
    const answer = await post(BODY, { memories });
    expect(answer.status).toBe(200);
    expect(await answer.json()).toEqual({ memories: FOUND.memories });
    expect(memories).toHaveBeenCalledWith(BODY);
    expect(await costs()).toEqual([{ cost_usd: '0.00012' }]);
  });

  it('stops before the monthly limit, while Magpie is paused, and on a bad request', async () => {
    const memories = vi.fn(async () => FOUND);
    expect((await post({ history: [] }, { memories })).status).toBe(422);
    await setFlag(db, 'all_paused', true);
    expect((await post(BODY, { memories })).status).toBe(503);
    await setFlag(db, 'all_paused', false);
    await setMonthlyCap(db, teamId, 1);
    await db.query("insert into agent.usage (team_id, kind, cost_usd) values ($1, 'build', 0.9)", [teamId]);
    expect((await post(BODY, { memories })).status).toBe(429);
    expect(memories).not.toHaveBeenCalled();
  });

  it('says when Claude did not answer', async () => {
    expect((await post(BODY)).status).toBe(502);
    expect(await costs()).toEqual([]);
  });
});

describe('reading memories in a later chat', () => {
  const contact: AppContact = { id: 9, email: 'Maya@example.com', magpie_memories: ['Uses the Pro plan'] };

  it('takes a customer who proved the email is theirs', () => {
    expect(rememberedFacts(contact, { email: 'maya@example.com', verified: true })).toEqual([{ label: 'From an earlier chat', value: 'Uses the Pro plan' }]);
  });

  it('gives nothing to someone who typed the email, proved another one, or has none', () => {
    expect(rememberedFacts(contact, { email: 'maya@example.com', verified: false })).toEqual([]);
    expect(rememberedFacts(contact, { email: 'other@example.com', verified: true })).toEqual([]);
    expect(rememberedFacts({ ...contact, magpie_memories: undefined }, { email: 'maya@example.com', verified: true })).toEqual([]);
    expect(rememberedFacts(null, { email: 'maya@example.com', verified: true })).toEqual([]);
  });
});
