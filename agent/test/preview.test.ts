import { NO_DRAFTING } from './helpers.js';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { BrainClient, BrainTurnRequest, BrainTurnReply } from '../src/brain.js';
import type { Db } from '../src/db.js';
import { monthSpend, setMonthlyCap } from '../src/trust.js';
import { saveSection } from '../src/train/sections.js';
import type { AppClient } from '../src/chatwoot.js';
import { runPreview, reservePreview, type PreviewInput } from '../src/preview.js';
import type { ConversationAttribute } from '../src/train/types.js';
import { POLICY_DEFAULTS, freshDb, internalApp, internalCall } from './helpers.js';

let db: Db;
const ACCOUNT_ID = 4;
const BOT_ID = 7;
const LIMIT_PER_HOUR = 60;
const OK = 200;
const TOO_MANY = 429;
const PREVIEW_COST = 0.004;

function fakeBrain(result: Partial<BrainTurnReply> = {}) {
  const requests: BrainTurnRequest[] = [];
  const brain: BrainClient = {
    runTurn: async request => {
      requests.push(request);
      return {
        matched: [],
        tool_results: [],
        usage: [],
        stopped: null,
        engine: 'magpie',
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
    ...NO_DRAFTING,
    putKnowledge: async () => ({ articles: 0, pieces: 0 }),
  };
  return { brain, requests };
}

const fakeApp = (teams = [{ id: 3, name: 'Billing' }]) => ({
  listTeams: vi.fn().mockResolvedValue(teams),
  getContact: vi.fn().mockResolvedValue(null),
  getCompany: async () => ({ id: 1 }),
});
const appClientFor = (): AppClient => fakeApp() as unknown as AppClient;

const ask = (brain: BrainClient, useDraft = true) =>
  internalApp(db, { brain, appClientFor }).request(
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
  await saveSection(db, 1, 'guidance', { items: [{ id: 'g1', category: 'other', title: 'Text', text: 'Draft text.', enabled: true, ...POLICY_DEFAULTS }] }, null);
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
      attributes: {},
      rule: null,
      procedure: null,
      guidance: [],
      labels: [],
      cost_usd: '0.00400',
      matched: [],
    });
  });

  it('returns the labels, cost and matched rules from the brain', async () => {
    const matched = [{ id: '12', title: 'Refund rules', kind: 'policy' as const, method: 'quick' as const, selected: true, rationale: 'Asked for money back' }];
    const { brain } = fakeBrain({ labels: ['billing'], matched });
    const body = await (await ask(brain)).json();
    expect(body.labels).toEqual(['billing']);
    expect(body.matched).toEqual(matched);
    expect(body.cost_usd).toBe('0.00400');
  });

  it('passes the channel and returns guideline titles', async () => {
    const { brain, requests } = fakeBrain({ guidance: ['g1', 'gone'] });
    const response = await internalApp(db, { brain, appClientFor }).request(
      `/internal/accounts/${ACCOUNT_ID}/preview`,
      internalCall('POST', {
        messages: [{ role: 'customer', content: 'hi' }],
        customer: { verified: false },
        use_draft: true,
        channel: 'email',
      }),
    );
    expect(requests[0]!.channel).toBe('email');
    expect((await response.json()).guidance).toEqual([{ title: 'Text' }]);
  });

  it('never records uses', async () => {
    await ask(fakeBrain({ guidance: ['g1'], procedure: { id: 'p1', title: 'Refund' } }).brain);
    expect(await count('item_uses')).toBe(0);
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

const URGENCY: ConversationAttribute = {
  key: 'urgency',
  name: 'Urgency',
  description: 'How soon',
  purpose: 'routing',
  values: [
    { name: 'Urgent', description: 'now' },
    { name: 'High', description: 'soon' },
  ],
  enabled: true,
};
const INPUT: PreviewInput = {
  messages: [{ role: 'customer', content: 'Help' }],
  customer: { verified: false },
  useDraft: true,
  connections: [],
  accountId: ACCOUNT_ID,
  contactId: null,
  channel: 'chat',
};

function brainDetecting(values: Record<string, string>, result: Partial<BrainTurnReply> = {}, detectCost = '0.001') {
  const { brain } = fakeBrain(result);
  const runTurn = vi.fn(brain.runTurn);
  const detect = vi.fn().mockResolvedValue({ values, cost_usd: detectCost });
  return { brain: { ...brain, runTurn, detect } as BrainClient, runTurn };
}

async function usageCost(usageId: number) {
  return Number((await db.query('select cost_usd from agent.usage where id = $1', [usageId])).rows[0].cost_usd);
}

describe('trying the whole pipeline', () => {
  beforeEach(async () => {
    await saveSection(db, 1, 'attributes', { items: [URGENCY] }, null);
  });

  it('a preview that matches a rule answers without the brain', async () => {
    await saveSection(db, 1, 'escalation', {
      rules: [{ id: 'r1', name: 'urgent', enabled: true, conditions: [{ field: 'attribute:urgency', op: 'is', value: 'Urgent' }], action: { kind: 'hand_off', team_id: 3, priority: null } }],
      guidance: [],
    }, null);
    const { brain, runTurn } = brainDetecting({ urgency: 'Urgent' });
    const usageId = (await reservePreview(db, 1))!;
    const result = await runPreview(db, brain, fakeApp(), 1, usageId, INPUT);
    expect(runTurn).not.toHaveBeenCalled();
    expect(result).toMatchObject({
      reply: '',
      handoff: true,
      attributes: { Urgency: 'Urgent' },
      rule: { name: 'urgent', because: 'Urgency is Urgent' },
      steps: [{ label: 'Would hand this to Billing (rule: urgent)' }],
    });
    expect(await usageCost(usageId)).toBeCloseTo(0.001);
  });

  it('says it would stay out of the chat for a stay-silent rule', async () => {
    await saveSection(db, 1, 'escalation', {
      rules: [{ id: 'r1', name: 'urgent', enabled: true, conditions: [{ field: 'attribute:urgency', op: 'is', value: 'Urgent' }], action: { kind: 'stay_silent' } }],
      guidance: [],
    }, null);
    const { brain } = brainDetecting({ urgency: 'Urgent' });
    const result = await runPreview(db, brain, fakeApp(), 1, (await reservePreview(db, 1))!, INPUT);
    expect(result.steps).toEqual([{ label: 'Would stay out of the chat (rule: urgent)' }]);
  });

  it.each([
    ['email', 'Channel::Email', true],
    ['chat', 'Channel::Email', false],
    ['chat', 'Channel::WebWidget', true],
  ] as const)('a try-out on %s checks a rule on %s as it would live', async (channel, value, matches) => {
    await saveSection(db, 1, 'escalation', {
      rules: [{ id: 'r1', name: 'by channel', enabled: true, conditions: [{ field: 'channel', op: 'is', value }], action: { kind: 'stay_silent' } }],
      guidance: [],
    }, null);
    const { brain } = brainDetecting({});
    const result = await runPreview(db, brain, fakeApp(), 1, (await reservePreview(db, 1))!, { ...INPUT, channel });
    expect(result.rule !== null).toBe(matches);
  });

  it('a preview as a contact sends that contact facts', async () => {
    await saveSection(db, 1, 'customer_data', { enabled: ['name'], labels: {}, fields: {} }, null);
    const app = fakeApp();
    app.getContact.mockResolvedValue({ id: 5, name: 'Ada' });
    const { brain, runTurn } = brainDetecting({});
    await runPreview(db, brain, app, 1, (await reservePreview(db, 1))!, { ...INPUT, contactId: 5 });
    expect(app.getContact).toHaveBeenCalledWith(ACCOUNT_ID, 5);
    expect(runTurn.mock.calls[0]![0].customer.facts).toContainEqual({ label: 'Name', value: 'Ada' });
  });

  it('a preview lists tags and the procedure it followed', async () => {
    const { brain } = brainDetecting({ urgency: 'High' }, { procedure: { id: 'p1', title: 'Refund request' } });
    const result = await runPreview(db, brain, fakeApp(), 1, (await reservePreview(db, 1))!, INPUT);
    expect(result.steps.slice(0, 2)).toEqual([{ label: 'Tagged: Urgency High' }, { label: 'Followed procedure: Refund request' }]);
    expect(result).toMatchObject({ attributes: { Urgency: 'High' }, procedure: 'Refund request', rule: null });
  });

  it('detection cost is saved on the usage row', async () => {
    const { brain } = brainDetecting({ urgency: 'High' });
    const usageId = (await reservePreview(db, 1))!;
    await runPreview(db, brain, fakeApp(), 1, usageId, INPUT);
    expect(await usageCost(usageId)).toBeCloseTo(PREVIEW_COST + 0.001);
  });

  it('answers 503 and keeps the place when the teams cannot be read', async () => {
    const failing = { ...fakeApp(), listTeams: vi.fn().mockRejectedValue(new Error('down')) };
    const { brain, requests } = fakeBrain();
    const response = await internalApp(db, { brain, appClientFor: () => failing as unknown as AppClient }).request(
      `/internal/accounts/${ACCOUNT_ID}/preview`,
      internalCall('POST', { messages: [{ role: 'customer', content: 'Hi' }], customer: { verified: false }, use_draft: true }),
    );
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: 'Magpie could not read your teams. Try again in a minute.' });
    expect(requests).toHaveLength(0);
    expect(await count('usage')).toBe(1);
  });
});
