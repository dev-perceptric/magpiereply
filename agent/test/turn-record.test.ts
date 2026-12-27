import { NO_DRAFTING, QUIET_APP } from './helpers.js';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createBrainClient } from '../src/brain.js';
import type { AppClient, AppMessage } from '../src/chatwoot.js';
import type { BrainClient, BrainTurnReply, BrainTurnRequest } from '../src/brain.js';
import type { Db } from '../src/db.js';
import { handleTurn, type TurnDeps } from '../src/jobs/turn.js';
import { TURN_RETRY_LIMIT } from '../src/queue.js';
import { setMonthlyCap } from '../src/trust.js';
import { DEFAULT_RULES } from '../src/channel-rules.js';
import { saveSection } from '../src/train/sections.js';
import { publishTrain } from '../src/train/releases.js';
import type { ConversationAttribute } from '../src/train/types.js';
import { createTestTeam, ENCRYPTION_KEY, freshDb, internalApp, internalCall } from './helpers.js';

let db: Db;

const CONVERSATION_ID = 55;
const CONTACT_ID = 9;
const INBOX_ID = 3;
const MESSAGE_ID = 3;
const INPUT_TOKENS = 900;
const CACHED_TOKENS = 100;
const OUTPUT_TOKENS = 80;
const ALL_INPUT_TOKENS = INPUT_TOKENS + CACHED_TOKENS;
const SECONDS = 2.5;
const HALF_DOLLAR = 0.5;
const ONE_DOLLAR = 1;
const ALMOST_ONE_DOLLAR = 0.99;
const STOPPED_TURN_COST = 0.02;
const TWO_DOLLARS = 2;
const QUARTER_DOLLAR = 0.25;

const CUSTOMER = (id: number, content: string): AppMessage => ({ id, content, message_type: 0, private: false, created_at: id });

function fakeApp(options: { messages?: AppMessage[]; channel?: string } = {}) {
  const calls = { sent: [] as string[], notes: [] as string[], opened: [] as number[], labelWrites: [] as string[][] };
  const appClientFor = (): AppClient => ({
    getConversation: async () => ({
      id: CONVERSATION_ID,
      status: 'pending',
      meta: { sender: { id: CONTACT_ID, name: 'Maya', email: 'maya@example.com' }, channel: options.channel ?? 'Channel::WebWidget', hmac_verified: true },
    }),
    listMessages: async () => options.messages ?? [CUSTOMER(MESSAGE_ID, 'Where is my order?')],
    createPrivateNote: async (_account, _conversation, content) => void calls.notes.push(content),
    openConversation: async (_account, conversationId) => void calls.opened.push(conversationId),
    sendReply: async (_account, _conversation, content) => void calls.sent.push(content),
    sendVerificationEmail: async () => undefined,
    setConversationAttributes: async () => undefined,
    listConversationLabels: async () => [],
    setConversationLabels: async (_account, _conversation, labels) => void calls.labelWrites.push(labels),
    getContact: async () => ({ id: CONTACT_ID }),
    getCompany: async () => ({ id: 1 }),
    listPortals: async () => [],
    listPublishedArticles: async () => [],
    listTeams: async () => [],
    assignTeam: async () => undefined,
    ...QUIET_APP,
    setPriority: async () => undefined,
  });
  return { appClientFor, calls };
}

const MATCHED = [{ id: 'p1', title: 'Order status', kind: 'policy' as const, method: 'prompt' as const, selected: true, rationale: null }];
const TOOLS = [{ name: 'lookup_order', arguments: { id: 1 }, result: { status: 'shipped' }, refused: false }];
const USAGE = [{ model: 'claude', input_tokens: INPUT_TOKENS, cached_input_tokens: CACHED_TOKENS, output_tokens: OUTPUT_TOKENS, cost_usd: '0.01200' }];

function fakeBrain(result: Partial<BrainTurnReply> = {}, detect: Record<string, string> = {}) {
  const requests: BrainTurnRequest[] = [];
  const brain: BrainClient = {
    runTurn: async request => {
      requests.push(request);
      return {
        reply: 'It shipped yesterday.',
        sources: [{ id: '12', title: 'Shipping', url: null }],
        check: { passed: true, unsupported: [] },
        handoff_note: null,
        guard: { flagged: false },
        tools: [{ name: 'lookup_order', arguments: { id: 1 } }],
        proposals: [],
        handoff: null,
        labels: [],
        matched: MATCHED,
        tool_results: TOOLS,
        usage: USAGE,
        stopped: null,
        engine: 'parlant',
        seconds: SECONDS,
        cost_usd: '0.01200',
        tokens: { input_tokens: INPUT_TOKENS, cached_input_tokens: CACHED_TOKENS, output_tokens: OUTPUT_TOKENS },
        ...result,
      };
    },
    grade: async () => ({ verdict: 'same', reason: '', cost_usd: '0' }),
    detect: async () => ({ values: detect, cost_usd: '0' }),
    ...NO_DRAFTING,
    putKnowledge: async () => ({ articles: 0, pieces: 0 }),
  };
  return { brain, requests };
}

const turn = (teamId: number, app: ReturnType<typeof fakeApp>, brain: BrainClient, extra: Partial<TurnDeps> = {}) =>
  handleTurn(
    { db, encryptionKey: ENCRYPTION_KEY, appClientFor: app.appClientFor, brain, ...extra },
    { id: 'j1', data: { teamId, conversationId: CONVERSATION_ID, inboxId: INBOX_ID } },
  );

async function turns() {
  return (await db.query('select * from agent.turns order by id')).rows;
}

async function setMode(teamId: number, mode: 'draft' | 'auto') {
  await db.query('update agent.teams set mode = $2 where id = $1', [teamId, mode]);
  await db.query('update agent.inbox_settings set mode = $3 where team_id = $1 and inbox_id = $2', [teamId, INBOX_ID, mode]);
}

async function setConversationCap(teamId: number, cap: number | null) {
  await db.query('update agent.teams set conversation_cap_usd = $2 where id = $1', [teamId, cap]);
}

// An earlier run on the same conversation that cost this much.
async function spent(teamId: number, costUsd: number) {
  await db.query("insert into agent.runs (team_id, conversation_id, status, cost_usd) values ($1, $2, 'done', $3)", [teamId, CONVERSATION_ID, costUsd]);
}

beforeEach(async () => {
  db ??= await freshDb();
  await db.query('truncate agent.teams restart identity cascade');
  await db.query('delete from agent.flags');
});

afterAll(async () => {
  await db?.end();
});

describe('turn records', () => {
  it('records a replied turn with matched rules, tools and cost', async () => {
    const { teamId } = await createTestTeam(db);
    await setMode(teamId, 'auto');
    const app = fakeApp();
    await turn(teamId, app, fakeBrain().brain);

    expect(app.calls.sent).toEqual(['It shipped yesterday.']);
    const rows = await turns();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      team_id: String(teamId),
      run_id: '1',
      conversation_id: String(CONVERSATION_ID),
      inbox_id: '3',
      channel: 'chat',
      engine: 'parlant',
      mode: 'auto',
      outcome: 'replied',
      handoff: false,
      labels: [],
      cost_usd: '0.01200',
      tokens_in: ALL_INPUT_TOKENS,
      tokens_out: OUTPUT_TOKENS,
      seconds: '2.50',
      reply: 'It shipped yesterday.',
      customer_message: 'Where is my order?',
      matched: MATCHED,
      tools: TOOLS,
      sources: [{ id: '12', title: 'Shipping', url: null }],
      check: { passed: true, unsupported: [] },
      usage: USAGE,
    });
  });

  it('records a drafted turn with the engine the brain names', async () => {
    const { teamId } = await createTestTeam(db);
    const app = fakeApp({ channel: 'Channel::Email' });
    await turn(teamId, app, fakeBrain({ engine: 'magpie' }).brain);

    const rows = await turns();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ outcome: 'drafted', mode: 'draft', engine: 'magpie', channel: 'email', handoff: false });
  });

  it('records a held back turn in auto mode', async () => {
    const { teamId } = await createTestTeam(db);
    await setMode(teamId, 'auto');
    await turn(teamId, fakeApp(), fakeBrain({ check: { passed: false, unsupported: ['yesterday'] } }).brain);
    expect((await turns()).map(row => row.outcome)).toEqual(['held_back']);
  });

  it('records a hand-off as handed off, never held back', async () => {
    const { teamId } = await createTestTeam(db);
    await setMode(teamId, 'auto');
    const brain = fakeBrain({ reply: null, check: null, handoff: { team: null, reason: 'Wants a person' }, labels: ['needs-human'] }).brain;
    await turn(teamId, fakeApp(), brain);
    expect(await turns()).toMatchObject([{ outcome: 'handed_off', handoff: true, labels: ['needs-human'] }]);
  });

  it('records a turn with no reply', async () => {
    const { teamId } = await createTestTeam(db);
    await turn(teamId, fakeApp(), fakeBrain({ reply: null, check: null }).brain);
    expect((await turns()).map(row => row.outcome)).toEqual(['no_reply']);
  });

  it('records one turn per customer message, not one per job', async () => {
    const { teamId } = await createTestTeam(db);
    const app = fakeApp();
    const { brain } = fakeBrain();
    await turn(teamId, app, brain);
    await turn(teamId, app, brain);
    expect(await turns()).toHaveLength(1);
  });

  it('records turns that skip the brain', async () => {
    // The monthly limit.
    const { teamId } = await createTestTeam(db);
    await setMode(teamId, 'auto');
    await setMonthlyCap(db, teamId, 0);
    const limited = fakeBrain();
    await turn(teamId, fakeApp(), limited.brain);
    expect(limited.requests).toHaveLength(0);
    expect(await turns()).toMatchObject([
      { outcome: 'monthly_limit', engine: 'none', cost_usd: '0.00000', tokens_in: 0, handoff: true, labels: ['needs-human'], customer_message: 'Where is my order?' },
    ]);

    // An escalation rule.
    await db.query('truncate agent.teams restart identity cascade');
    const second = await createTestTeam(db);
    const urgency: ConversationAttribute = {
      key: 'urgency',
      name: 'Urgency',
      description: 'How soon',
      purpose: 'routing',
      values: [{ name: 'Urgent', description: 'Now' }],
      enabled: true,
    };
    await saveSection(db, second.teamId, 'attributes', { items: [urgency] }, null);
    await saveSection(
      db,
      second.teamId,
      'escalation',
      {
        rules: [{ id: 'r1', name: 'urgent', enabled: true, conditions: [{ field: 'attribute:urgency', op: 'is', value: 'Urgent' }], action: { kind: 'hand_off', team_id: null, priority: null } }],
        guidance: [],
      },
      null,
    );
    await publishTrain(db, second.teamId, { note: '', by: null });
    const ruled = fakeBrain({}, { urgency: 'Urgent' });
    await turn(second.teamId, fakeApp(), ruled.brain);
    expect(ruled.requests).toHaveLength(0);
    expect(await turns()).toMatchObject([{ outcome: 'rule_hand_off', engine: 'rule', cost_usd: '0.00000', handoff: true, labels: ['needs-human'] }]);
  });

  it('records the two-tries hand-off', async () => {
    const { teamId } = await createTestTeam(db);
    await setMode(teamId, 'auto');
    await db.query(
      'insert into agent.conversations (team_id, conversation_id, last_message_id, auto_replies, open_replies) values ($1, $2, 1, $3, $3)',
      [teamId, CONVERSATION_ID, DEFAULT_RULES.max_replies],
    );
    const { brain, requests } = fakeBrain();
    await turn(teamId, fakeApp(), brain);
    expect(requests).toHaveLength(0);
    expect(await turns()).toMatchObject([{ outcome: 'handed_off', engine: 'none', handoff: true, labels: ['needs-human'] }]);
  });
});

describe('the conversation cap', () => {
  it('hands off at the conversation cap without calling the brain', async () => {
    const { teamId } = await createTestTeam(db);
    await setConversationCap(teamId, HALF_DOLLAR);
    await spent(teamId, HALF_DOLLAR);
    const app = fakeApp();
    const { brain, requests } = fakeBrain();
    await turn(teamId, app, brain);

    expect(requests).toHaveLength(0);
    expect(app.calls.sent).toEqual([]);
    expect(app.calls.notes).toHaveLength(1);
    expect(app.calls.notes[0]).toContain("Magpie reached this conversation's limit of $0.50");
    expect(app.calls.opened).toEqual([CONVERSATION_ID]);
    expect(app.calls.labelWrites).toEqual([['needs-human']]);
    expect(await turns()).toMatchObject([
      { outcome: 'conversation_cap', engine: 'none', handoff: true, labels: ['needs-human'], cost_usd: '0.00000' },
    ]);
    const state = (await db.query('select handed_off from agent.conversations')).rows[0];
    expect(state).toEqual({ handed_off: true });
  });

  it('hands off when the brain stops for budget', async () => {
    const { teamId } = await createTestTeam(db);
    await setMode(teamId, 'auto');
    await setConversationCap(teamId, ONE_DOLLAR);
    await spent(teamId, ALMOST_ONE_DOLLAR);
    const app = fakeApp();
    const { brain, requests } = fakeBrain({ reply: null, check: null, stopped: 'budget', cost_usd: '0.02000' });
    await turn(teamId, app, brain);

    expect(requests).toHaveLength(1);
    expect(app.calls.sent).toEqual([]);
    expect(app.calls.notes).toHaveLength(1);
    expect(app.calls.notes[0]).toContain("Magpie reached this conversation's limit of $1.00");
    expect(app.calls.opened).toEqual([CONVERSATION_ID]);
    expect(app.calls.labelWrites).toEqual([['needs-human']]);
    expect(await turns()).toMatchObject([{ outcome: 'budget_stop', engine: 'parlant', handoff: true, labels: ['needs-human'], cost_usd: '0.02000' }]);
    const run = (await db.query('select cost_usd from agent.runs where job_id = $1', ['j1'])).rows[0];
    expect(Number(run.cost_usd)).toBe(STOPPED_TURN_COST);
    const state = (await db.query('select handed_off from agent.conversations')).rows[0];
    expect(state).toEqual({ handed_off: true });
  });

  it('sends the budget only when a cap is set', async () => {
    const { teamId } = await createTestTeam(db);
    const first = fakeBrain();
    await turn(teamId, fakeApp(), first.brain);
    expect(first.requests[0]!.budget).toBeNull();

    await db.query('truncate agent.teams restart identity cascade');
    const second = await createTestTeam(db);
    await setConversationCap(second.teamId, TWO_DOLLARS);
    await spent(second.teamId, QUARTER_DOLLAR);
    const capped = fakeBrain();
    await turn(second.teamId, fakeApp(), capped.brain);
    expect(capped.requests[0]!.budget).toEqual({ spent_usd: '0.25000', cap_usd: '2.00' });
  });
});

describe('failed turns', () => {
  const failingBrain = (message: string): BrainClient => ({
    ...fakeBrain().brain,
    runTurn: async () => {
      throw new Error(message);
    },
  });
  const attempt = (teamId: number, app: ReturnType<typeof fakeApp>, brain: BrainClient, retryCount: number) =>
    handleTurn(
      { db, encryptionKey: ENCRYPTION_KEY, appClientFor: app.appClientFor, brain },
      { id: 'j1', data: { teamId, conversationId: CONVERSATION_ID, inboxId: INBOX_ID }, retryCount },
    );

  it('records nothing while the queue will try again', async () => {
    const { teamId } = await createTestTeam(db);
    for (let retry = 0; retry < TURN_RETRY_LIMIT; retry += 1) {
      await expect(attempt(teamId, fakeApp(), failingBrain('brain unavailable'), retry)).rejects.toThrow('brain unavailable');
    }
    expect(await turns()).toEqual([]);
  });

  it('records a failed turn with the error on the last try', async () => {
    const { teamId } = await createTestTeam(db);
    await setMode(teamId, 'auto');
    const app = fakeApp({ channel: 'Channel::Email' });
    const error = `brain unavailable ${'x'.repeat(5000)}`;
    await expect(attempt(teamId, app, failingBrain(error), TURN_RETRY_LIMIT)).rejects.toThrow('brain unavailable');

    const rows = await turns();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      outcome: 'failed',
      engine: 'none',
      channel: 'email',
      mode: 'auto',
      handoff: false,
      cost_usd: '0.00000',
      customer_message: 'Where is my order?',
      run_id: '1',
    });
    expect(rows[0].reply).toBe(error.slice(0, 4000));
    expect(app.calls.sent).toEqual([]);
  });

  it('names the engine when the brain answered before the turn failed', async () => {
    const { teamId } = await createTestTeam(db);
    const app = fakeApp();
    // The draft can't be saved after the brain answered, so the turn fails before its record is written.
    await db.query('alter table agent.drafts add constraint no_drafts check (false) not valid');
    try {
      await expect(attempt(teamId, app, fakeBrain({ engine: 'magpie' }).brain, TURN_RETRY_LIMIT)).rejects.toThrow();
    } finally {
      await db.query('alter table agent.drafts drop constraint no_drafts');
    }
    expect(await turns()).toMatchObject([{ outcome: 'failed', engine: 'magpie', mode: 'draft', channel: 'chat' }]);
  });

  it('adds no second record when the turn was already recorded', async () => {
    const { teamId } = await createTestTeam(db);
    await setMode(teamId, 'auto');
    const app = fakeApp();
    // The reply is saved and recorded, then sending it fails on every try.
    const failingSend = (): AppClient => ({
      ...app.appClientFor(),
      sendReply: async () => {
        throw new Error('app down');
      },
    });
    const failing = { ...app, appClientFor: failingSend };
    await expect(attempt(teamId, failing, fakeBrain().brain, 0)).rejects.toThrow('app down');
    await expect(attempt(teamId, failing, fakeBrain().brain, TURN_RETRY_LIMIT)).rejects.toThrow('app down');
    expect((await turns()).map(row => row.outcome)).toEqual(['replied']);
  });
});

describe('from the brain to Sessions', () => {
  it('shows a turn from a stub brain server with every field', async () => {
    const { teamId } = await createTestTeam(db);
    await setMode(teamId, 'auto');
    const received: BrainTurnRequest[] = [];
    const reply = {
      reply: 'It shipped yesterday.',
      sources: [{ id: '12', title: 'Shipping', url: null }],
      check: { passed: true, unsupported: [] },
      handoff_note: null,
      guard: { flagged: false },
      tools: [{ name: 'lookup_order', arguments: { id: 1 } }],
      proposals: [],
      handoff: null,
      labels: ['shipping'],
      matched: MATCHED,
      tool_results: TOOLS,
      usage: USAGE,
      stopped: null,
      engine: 'parlant',
      seconds: SECONDS,
      cost_usd: '0.01200',
      tokens: { input_tokens: INPUT_TOKENS, cached_input_tokens: CACHED_TOKENS, output_tokens: OUTPUT_TOKENS },
    };
    const server = createServer((request, response) => {
      let body = '';
      request.on('data', chunk => (body += chunk));
      request.on('end', () => {
        received.push(JSON.parse(body) as BrainTurnRequest);
        response.setHeader('content-type', 'application/json');
        response.end(JSON.stringify(reply));
      });
    });
    await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
    try {
      const { port } = server.address() as AddressInfo;
      const app = fakeApp();
      await turn(teamId, app, createBrainClient(`http://127.0.0.1:${port}`, 'key'));
      expect(received).toHaveLength(1);
      expect(app.calls.sent).toEqual(['It shipped yesterday.']);

      const list = (await (await internalApp(db).request('/internal/accounts/1/sessions', internalCall('GET'))).json()) as any;
      expect(list.sessions).toHaveLength(1);
      expect(list.sessions[0]).toMatchObject({
        conversation_id: CONVERSATION_ID,
        channel: 'chat',
        turns: 1,
        labels: ['shipping'],
        handoff: false,
        last_reply: 'It shipped yesterday.',
      });
      expect(list.sessions[0].cost_usd).toBe('0.01200');

      const detail = (await (await internalApp(db).request(`/internal/accounts/1/sessions/${CONVERSATION_ID}`, internalCall('GET'))).json()) as any;
      expect(detail.conversation_id).toBe(CONVERSATION_ID);
      expect(detail.turns).toHaveLength(1);
      expect(detail.turns[0]).toMatchObject({
        channel: 'chat',
        engine: 'parlant',
        mode: 'auto',
        outcome: 'replied',
        handoff: false,
        labels: ['shipping'],
        cost_usd: '0.01200',
        tokens_in: ALL_INPUT_TOKENS,
        tokens_out: OUTPUT_TOKENS,
        seconds: SECONDS,
        reply: 'It shipped yesterday.',
        customer_message: 'Where is my order?',
        matched: MATCHED,
        tools: TOOLS,
        sources: reply.sources,
        check: reply.check,
        usage: USAGE,
      });
    } finally {
      await new Promise(resolve => server.close(resolve));
    }
  });
});
