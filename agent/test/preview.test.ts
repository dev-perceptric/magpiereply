import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import type { BrainClient, BrainTurnRequest, BrainTurnResult } from '../src/brain.js';
import type { Db } from '../src/db.js';
import { monthSpend } from '../src/trust.js';
import { freshDb, internalApp, internalCall } from './helpers.js';

let db: Db;
const ACCOUNT_ID = 4;
const BOT_ID = 7;
const LIMIT_PER_HOUR = 60;
const OK = 200;
const TOO_MANY = 429;
const PREVIEW_COST = 0.004;

function fakeBrain(result: Partial<BrainTurnResult> = {}) {
  const requests: BrainTurnRequest[] = [];
  const brain: BrainClient = {
    runTurn: async request => {
      requests.push(request);
      return {
        reply: 'I found a duplicate $34.00 charge.',
        sources: [{ id: '12', title: 'Refunds', url: null }],
        check: { passed: true, unsupported: [] },
        handoff_note: null,
        tools: [
          { name: 'list_recent_charges', arguments: {} },
          { name: 'propose_refund', arguments: { charge_id: 'pi_2' }, preview: true, would: { charge_id: 'pi_2', amount: '34.00 USD' } },
        ],
        proposals: [],
        handoff: null,
        seconds: 1,
        cost_usd: String(PREVIEW_COST),
        tokens: {},
        ...result,
      };
    },
    grade: async () => ({ verdict: 'same', reason: '', cost_usd: '0' }),
    putKnowledge: async () => ({ articles: 0, pieces: 0 }),
  };
  return { brain, requests };
}

const ask = (brain: BrainClient, useDraft = true) =>
  internalApp(db, { brain }).request(
    `/internal/accounts/${ACCOUNT_ID}/preview`,
    internalCall('POST', {
      messages: [{ role: 'customer', content: 'I was charged twice' }],
      customer: { email: 'maya@example.com', verified: true },
      use_draft: useDraft,
    }),
  );

const count = async (table: string) => (await db.query(`select count(*)::int as n from agent.${table}`)).rows[0].n as number;

beforeEach(async () => {
  db ??= await freshDb();
  await db.query('truncate agent.teams restart identity cascade');
  await internalApp(db).request(`/internal/accounts/${ACCOUNT_ID}/connect`, internalCall('POST', { name: 'Acme', bot_id: BOT_ID, bot_token: 't', bot_secret: 's' }));
  await internalApp(db).request(
    `/internal/accounts/${ACCOUNT_ID}/behavior`,
    internalCall('PUT', { name: 'Pip', tone: 'formal', instructions: 'Draft text.', handoff_rules: [], updated_at: null }),
  );
});

afterAll(async () => {
  await db?.end();
});

describe('trying Magpie out', () => {
  it('preview uses the draft when asked', async () => {
    const { brain, requests } = fakeBrain();
    const response = await ask(brain);
    expect(response.status).toBe(OK);
    expect(requests[0]!.preview).toBe(true);
    expect(requests[0]!.behavior).toMatchObject({ name: 'Pip', instructions: 'Draft text.' });
    expect(requests[0]!.history).toEqual([{ role: 'customer', content: 'I was charged twice' }]);
    expect(await response.json()).toEqual({
      reply: 'I found a duplicate $34.00 charge.',
      steps: [{ label: 'Looked up recent charges' }, { label: 'Would refund $34.00 (preview)' }],
      sources: [{ title: 'Refunds' }],
      handoff: false,
    });
  });

  it('uses the live behavior when the draft is not asked for', async () => {
    const { brain, requests } = fakeBrain();
    await ask(brain, false);
    expect(requests[0]!.behavior).toMatchObject({ name: 'Magpie', instructions: '' });
  });

  it('preview counts toward the spending cap but not billing', async () => {
    await ask(fakeBrain().brain);
    const saved = (await db.query('select kind, cost_usd from agent.usage')).rows;
    expect(saved).toEqual([{ kind: 'preview', cost_usd: String(PREVIEW_COST.toFixed(5)) }]);
    expect(await monthSpend(db, 1)).toBeCloseTo(PREVIEW_COST);
    expect(await count('runs')).toBe(0);
    expect(await count('events')).toBe(0);
    expect(await count('conversations')).toBe(0);
    expect(await count('drafts')).toBe(0);
  });

  it('preview is limited to 60 an hour', async () => {
    await db.query(
      "insert into agent.usage (team_id, kind, cost_usd) select 1, 'preview', 0 from generate_series(1, $1)",
      [LIMIT_PER_HOUR],
    );
    const response = await ask(fakeBrain().brain);
    expect(response.status).toBe(TOO_MANY);
    expect(await response.json()).toEqual({ error: 'You can try 60 messages an hour. Try again in a few minutes.' });
  });
});
