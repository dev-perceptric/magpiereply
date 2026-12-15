import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import type { BrainClient, BrainTurnRequest, BrainTurnResult } from '../src/brain.js';
import type { Db } from '../src/db.js';
import { monthSpend, setMonthlyCap } from '../src/trust.js';
import { saveSection } from '../src/train/sections.js';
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
    detect: async () => ({ values: {}, cost_usd: '0' }),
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
  await saveSection(db, 1, 'basics', { name: 'Pip', tone: 'formal', length: 'standard' }, null);
  await saveSection(db, 1, 'guidance', { items: [{ id: 'g1', category: 'other', title: 'Text', text: 'Draft text.', enabled: true }] }, null);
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
    expect(requests[0]!.train).toMatchObject({ name: 'Pip', guidance: [{ text: 'Draft text.' }] });
    expect(requests[0]!.history).toEqual([{ role: 'customer', content: 'I was charged twice' }]);
    expect(await response.json()).toEqual({
      reply: 'I found a duplicate $34.00 charge.',
      steps: [{ label: 'Looked up recent charges' }, { label: 'Would refund $34.00 (preview)' }],
      sources: [{ title: 'Refunds' }],
      handoff: false,
    });
  });

  it('uses the live Train settings when the draft is not asked for', async () => {
    const { brain, requests } = fakeBrain();
    await ask(brain, false);
    expect(requests[0]!.train).toMatchObject({ name: 'Magpie', guidance: [] });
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

  it("stops once the month's spending cap is reached", async () => {
    await setMonthlyCap(db, 1, 1);
    await db.query("insert into agent.usage (team_id, kind, cost_usd) values (1, 'preview', 1)");
    const { brain, requests } = fakeBrain();
    const response = await ask(brain);
    expect(response.status).toBe(TOO_MANY);
    expect(await response.json()).toEqual({
      error: "Magpie reached this month's spending limit of $1. Raise the limit to keep trying it out.",
    });
    expect(requests).toHaveLength(0);
  });

  it('parallel previews cannot get past the hourly limit', async () => {
    const ALREADY_USED = LIMIT_PER_HOUR - 1;
    const AT_ONCE = 5;
    await db.query(
      "insert into agent.usage (team_id, kind, cost_usd) select 1, 'preview', 0 from generate_series(1, $1)",
      [ALREADY_USED],
    );
    const { brain } = fakeBrain();
    const slowBrain: BrainClient = {
      ...brain,
      runTurn: async request => {
        await new Promise(resolve => setTimeout(resolve, 50));
        return brain.runTurn(request);
      },
    };
    const responses = await Promise.all(Array.from({ length: AT_ONCE }, () => ask(slowBrain)));
    expect(responses.map(response => response.status).sort()).toEqual([OK, TOO_MANY, TOO_MANY, TOO_MANY, TOO_MANY]);
    expect(await count('usage')).toBe(LIMIT_PER_HOUR);
  });

  it('a preview the brain fails on still counts toward the hour', async () => {
    const failing: BrainClient = {
      ...fakeBrain().brain,
      runTurn: async () => {
        throw new Error('brain down');
      },
    };
    await ask(failing);
    expect(await count('usage')).toBe(1);
  });
});
