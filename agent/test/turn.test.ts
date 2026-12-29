import { NO_DRAFTING, QUIET_APP } from './helpers.js';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { AppApiError, type AppClient, type AppConversation, type AppMessage } from '../src/chatwoot.js';
import type { BrainClient, BrainTurnRequest, BrainTurnReply } from '../src/brain.js';
import type { Db } from '../src/db.js';
import { customerOf, handleTurn, historyOf } from '../src/jobs/turn.js';
import { POLICY_DEFAULTS, createTestTeam, ENCRYPTION_KEY, freshDb } from './helpers.js';
import { latestDraft } from '../src/repo.js';
import { saveSection } from '../src/train/sections.js';
import { publishTrain } from '../src/train/releases.js';
import type { ConversationAttribute, EscalationRule, RuleAction } from '../src/train/types.js';

let db: Db;

function fakeApp(options: { status?: string; messages?: AppMessage[]; teams?: Array<{ id: number; name: string }>; failNote?: boolean; failOpen?: { times: number }; labels?: string[]; failLabels?: boolean; conversation?: AppConversation; getContact?: AppClient['getContact'] } = {}) {
  const calls = { tokens: [] as string[], notes: [] as Array<{ accountId: number; conversationId: number; content: string }>, opened: [] as number[],
    assigned: [] as Array<{ conversationId: number; teamId: number }>, priorities: [] as string[], labelWrites: [] as string[][] };
  const appClientFor = (token: string): AppClient => {
    calls.tokens.push(token);
    return {
      getConversation: async () =>
        options.conversation ?? {
          id: 55,
          status: calls.opened.length > 0 ? 'open' : (options.status ?? 'pending'),
          meta: { sender: { id: 9, name: 'Maya', email: 'maya@example.com' }, channel: 'Channel::WebWidget', hmac_verified: true },
        },
      listMessages: async () =>
        options.messages ?? [
          { id: 1, content: 'Hi', message_type: 0, private: false, created_at: 1 },
          { id: 2, content: 'Looking into it', message_type: 1, private: false, created_at: 2 },
          { id: 3, content: 'I was charged twice', message_type: 0, private: false, created_at: 3 },
        ],
      createPrivateNote: async (accountId, conversationId, content) => {
        if (options.failNote) throw new Error('app unavailable');
        calls.notes.push({ accountId, conversationId, content });
      },
      openConversation: async (_accountId, conversationId) => {
        if (options.failOpen && options.failOpen.times > 0) {
          options.failOpen.times -= 1;
          throw new Error('app unavailable');
        }
        calls.opened.push(conversationId);
      },
      sendReply: async () => {
        throw new Error('a turn never sends to the customer');
      },
      sendVerificationEmail: async () => undefined,
      setConversationAttributes: async () => undefined,
      listConversationLabels: async () => options.labels ?? [],
      setConversationLabels: async (_accountId, _conversationId, labels) => {
        if (options.failLabels) throw new Error('labels unavailable');
        calls.labelWrites.push(labels);
      },
      getContact: options.getContact ?? (async () => ({ id: 9 })),
      getCompany: async () => ({ id: 1 }),
      listPortals: async () => [],
      listPublishedArticles: async () => [],
      listTeams: async () => options.teams ?? [],
      assignTeam: async (_accountId, conversationId, teamId) => {
        calls.assigned.push({ conversationId, teamId });
      },
      ...QUIET_APP,
      setPriority: async (_accountId, _conversationId, priority) => {
        calls.priorities.push(priority);
      },
    };
  };
  return { appClientFor, calls };
}

beforeEach(async () => {
  db ??= await freshDb();
  await db.query('truncate agent.teams restart identity cascade');
});

afterAll(async () => {
  await db?.end();
});

describe('handleTurn', () => {
  it('reads the conversation with the bot key, posts a private note and records the run', async () => {
    const { teamId } = await createTestTeam(db, { accountId: 4 });
    const { appClientFor, calls } = fakeApp();

    await handleTurn({ db, encryptionKey: ENCRYPTION_KEY, appClientFor }, { id: 'job-1', data: { teamId, conversationId: 55 } });

    expect(calls.tokens).toEqual(['bot-api-key']);
    expect(calls.notes).toEqual([{ accountId: 4, conversationId: 55, content: 'Magpie received this (run #1).' }]);
    const run = (await db.query('select status, job_id, attempt from agent.runs')).rows[0];
    expect(run).toEqual({ status: 'done', job_id: 'job-1', attempt: 1 });
    const steps = (await db.query('select name, output from agent.run_steps order by id')).rows;
    expect(steps.map(step => step.name)).toEqual(['load_messages', 'post_note']);
    expect(steps[0].output).toEqual({ count: 3, lastCustomerMessageId: 3 });
  });

  it('marks the run failed and lets the queue retry when the app is down', async () => {
    const { teamId } = await createTestTeam(db);
    const { appClientFor } = fakeApp({ failNote: true });

    await expect(
      handleTurn({ db, encryptionKey: ENCRYPTION_KEY, appClientFor }, { id: 'job-2', data: { teamId, conversationId: 55 }, retryCount: 2 }),
    ).rejects.toThrow('app unavailable');

    const run = (await db.query('select status, error, attempt from agent.runs')).rows[0];
    expect(run).toEqual({ status: 'failed', error: 'app unavailable', attempt: 3 });
  });

  it('does nothing for a team that turned the agent off', async () => {
    const { teamId } = await createTestTeam(db);
    await db.query("update agent.teams set mode = 'off' where id = $1", [teamId]);
    const { appClientFor, calls } = fakeApp();

    await handleTurn({ db, encryptionKey: ENCRYPTION_KEY, appClientFor }, { id: 'job-3', data: { teamId, conversationId: 55 } });

    expect(calls.tokens).toHaveLength(0);
    expect((await db.query('select count(*)::int as n from agent.runs')).rows[0].n).toBe(0);
  });
});

function fakeBrain(result: Partial<BrainTurnReply> = {}, options: { fail?: boolean } = {}) {
  const requests: BrainTurnRequest[] = [];
  const brain: BrainClient = {
    runTurn: async request => {
      requests.push(request);
      if (options.fail) throw new Error('brain unavailable');
      return {
        matched: [],
        engine: 'magpie',
        tool_results: [],
        usage: [],
        stopped: null,
        reply: 'I see two charges of $34.00. Shall I refund the duplicate?',
        sources: [],
        check: { passed: true, unsupported: [] },
        handoff_note: null,
        tools: [{ name: 'list_recent_charges', arguments: {} }],
        proposals: [{ action: 'refund', charge_id: 'pi_2', amount: '34.00 USD', approval: 'customer_confirms' }],
        handoff: null,
        seconds: 3.2,
        cost_usd: '0.01200',
        tokens: { input_tokens: 900, cached_input_tokens: 100, output_tokens: 80 },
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

describe('handleTurn with the brain', () => {
  it('sends the conversation with the verified customer and posts the draft as a note', async () => {
    const { teamId } = await createTestTeam(db, { accountId: 4 });
    const { appClientFor, calls } = fakeApp();
    const { brain, requests } = fakeBrain();

    await handleTurn({ db, encryptionKey: ENCRYPTION_KEY, appClientFor, brain }, { id: 'job-b1', data: { teamId, conversationId: 55 } });

    expect(requests).toHaveLength(1);
    expect(requests[0]!.history).toEqual([
      { role: 'customer', content: 'Hi' },
      { role: 'agent', content: 'Looking into it' },
      { role: 'customer', content: 'I was charged twice' },
    ]);
    expect(requests[0]!.customer).toEqual({ id: '9', name: 'Maya', email: 'maya@example.com', verified: true, facts: [] });
    expect(calls.notes).toHaveLength(1);
    expect(calls.notes[0]!.content).toContain('Shall I refund the duplicate?');
    expect(calls.notes[0]!.content).toContain('Proposed refund: 34.00 USD for pi_2, needs the customer to confirm.');
    expect(calls.opened).toEqual([55]);

    const state = (await db.query('select last_message_id, pending_note from agent.conversations')).rows[0];
    expect(state).toEqual({ last_message_id: '3', pending_note: null });
    const step = (await db.query("select tokens_in, tokens_out from agent.run_steps where name = 'brain'")).rows[0];
    expect(step).toEqual({ tokens_in: 1000, tokens_out: 80 });
    const draft = (await db.query('select conversation_id, reply, proposals, status from agent.drafts')).rows[0];
    expect(draft).toEqual({
      conversation_id: '55',
      reply: 'I see two charges of $34.00. Shall I refund the duplicate?',
      proposals: [{ action: 'refund', charge_id: 'pi_2', amount: '34.00 USD', approval: 'customer_confirms' }],
      status: 'pending',
    });
  });

  it('asks the brain only when the customer wrote something new, and leaves private drafts out', async () => {
    const { teamId } = await createTestTeam(db);
    const first = fakeApp();
    const { brain, requests } = fakeBrain();
    await handleTurn({ db, encryptionKey: ENCRYPTION_KEY, appClientFor: first.appClientFor, brain }, { id: 'j1', data: { teamId, conversationId: 55 } });
    await handleTurn({ db, encryptionKey: ENCRYPTION_KEY, appClientFor: first.appClientFor, brain }, { id: 'j2', data: { teamId, conversationId: 55 } });
    expect(requests).toHaveLength(1);

    const later = fakeApp({
      messages: [
        { id: 3, content: 'I was charged twice', message_type: 0, private: false, created_at: 3 },
        { id: 4, content: 'Magpie draft', message_type: 1, private: true, created_at: 4 },
        { id: 5, content: 'Yes please refund it', message_type: 0, private: false, created_at: 5 },
      ],
    });
    await handleTurn({ db, encryptionKey: ENCRYPTION_KEY, appClientFor: later.appClientFor, brain }, { id: 'j3', data: { teamId, conversationId: 55 } });
    expect(requests).toHaveLength(2);
    expect(requests[1]!.history).toEqual([
      { role: 'customer', content: 'I was charged twice' },
      { role: 'customer', content: 'Yes please refund it' },
    ]);
  });

  it('posts a saved draft on retry without asking the brain again when the note failed', async () => {
    const { teamId } = await createTestTeam(db);
    const { brain, requests } = fakeBrain();
    const broken = fakeApp({ failNote: true });
    await expect(
      handleTurn({ db, encryptionKey: ENCRYPTION_KEY, appClientFor: broken.appClientFor, brain }, { id: 'j1', data: { teamId, conversationId: 55 } }),
    ).rejects.toThrow('app unavailable');
    const pending = (await db.query('select pending_note from agent.conversations')).rows[0];
    expect(pending.pending_note).toContain('Shall I refund the duplicate?');

    const working = fakeApp();
    await handleTurn(
      { db, encryptionKey: ENCRYPTION_KEY, appClientFor: working.appClientFor, brain },
      { id: 'j1', data: { teamId, conversationId: 55 }, retryCount: 1 },
    );
    expect(requests).toHaveLength(1);
    expect(working.calls.notes).toHaveLength(1);
    expect((await db.query('select pending_note from agent.conversations')).rows[0].pending_note).toBeNull();
  });

  it('a brain failure fails the run so the queue retries, and saves nothing', async () => {
    const { teamId } = await createTestTeam(db);
    const { appClientFor, calls } = fakeApp();
    const { brain } = fakeBrain({}, { fail: true });
    await expect(
      handleTurn({ db, encryptionKey: ENCRYPTION_KEY, appClientFor, brain }, { id: 'j1', data: { teamId, conversationId: 55 } }),
    ).rejects.toThrow('brain unavailable');
    expect(calls.notes).toHaveLength(0);
    expect((await db.query('select count(*)::int as n from agent.conversations')).rows[0].n).toBe(0);
  });

  it('stops drafting once the conversation is handed off', async () => {
    const { teamId } = await createTestTeam(db);
    const { brain, requests } = fakeBrain({ proposals: [], handoff: { team: 'Billing', reason: 'chargeback' } });
    const first = fakeApp();
    await handleTurn({ db, encryptionKey: ENCRYPTION_KEY, appClientFor: first.appClientFor, brain }, { id: 'j1', data: { teamId, conversationId: 55 } });
    expect(first.calls.notes[0]!.content).toContain('Suggested handoff to Billing: chargeback');

    const later = fakeApp({ status: 'open', messages: [{ id: 9, content: 'hello?', message_type: 0, private: false, created_at: 9 }] });
    await handleTurn({ db, encryptionKey: ENCRYPTION_KEY, appClientFor: later.appClientFor, brain }, { id: 'j2', data: { teamId, conversationId: 55 } });
    expect(requests).toHaveLength(1);
    expect(later.calls.notes).toHaveLength(0);
  });
});

describe('customer facts in a turn', () => {
  const contact = {
    id: 9,
    name: 'Ada',
    email: 'ada@example.com',
    additional_attributes: { country: 'Canada', city: 'Toronto' },
  };

  it('sends the customer facts to the brain', async () => {
    const { teamId } = await createTestTeam(db);
    await db.query(
      `insert into agent.train_sections (team_id, state, section, value) values ($1, 'live', 'customer_data', $2::jsonb)`,
      [teamId, JSON.stringify({ enabled: ['name', 'email', 'country'], labels: {} })],
    );
    const { appClientFor } = fakeApp({ getContact: async () => contact });
    const { brain, requests } = fakeBrain();
    await handleTurn({ db, encryptionKey: ENCRYPTION_KEY, appClientFor, brain }, { id: 'f1', data: { teamId, conversationId: 55 } });
    expect(requests[0]!.customer.facts).toEqual([
      { label: 'Name', value: 'Ada' },
      { label: 'Email', value: 'ada@example.com' },
      { label: 'Country', value: 'Canada' },
    ]);
    const step = (await db.query("select input from agent.run_steps where name = 'brain'")).rows[0];
    expect(step.input.facts).toBe(3);
  });

  it('a missing contact still answers with no facts', async () => {
    const { teamId } = await createTestTeam(db);
    const { appClientFor } = fakeApp({
      getContact: async () => {
        throw new AppApiError('Not Found', 404);
      },
    });
    const { brain, requests } = fakeBrain();
    await handleTurn({ db, encryptionKey: ENCRYPTION_KEY, appClientFor, brain }, { id: 'f2', data: { teamId, conversationId: 55 } });
    expect(requests).toHaveLength(1);
    expect(requests[0]!.customer.facts).toEqual([]);
  });
});

describe('customerOf', () => {
  const base = { id: 55, meta: { sender: { id: 9, name: 'Maya', email: 'maya@example.com' } } };

  it('puts the sources, the fact check and the handoff note in the note and the draft', async () => {
    const { teamId } = await createTestTeam(db, { accountId: 4 });
    const { appClientFor, calls } = fakeApp();
    const { brain } = fakeBrain({
      reply: 'Refunds take 2 days.',
      sources: [{ id: '12', title: 'Refunds', url: 'https://app.example.com/hc/help/articles/refunds' }],
      check: { passed: false, unsupported: ['Refunds take 2 days.'] },
      proposals: [],
      handoff: { team: 'Billing', reason: 'chargeback' },
      handoff_note: 'Maya wants to reverse a March charge.',
    });

    await handleTurn({ db, encryptionKey: ENCRYPTION_KEY, appClientFor, brain }, { id: 'job-s1', data: { teamId, conversationId: 55 } });

    const note = calls.notes[0]!.content;
    expect(note).toContain('Check before sending. Not found in your knowledge:\n- Refunds take 2 days.');
    expect(note).toContain('Sources:\n- Refunds (https://app.example.com/hc/help/articles/refunds)');
    expect(note).toContain('For the person taking over: Maya wants to reverse a March charge.');
    const draft = await latestDraft(db, teamId, 55);
    expect(draft).toMatchObject({
      sources: [{ id: '12', title: 'Refunds' }],
      factCheck: { passed: false, unsupported: ['Refunds take 2 days.'] },
      handoffNote: 'Maya wants to reverse a March charge.',
    });
  });

  it('trusts the widget identity check or the email channel only', () => {
    expect(customerOf({ ...base, meta: { ...base.meta, channel: 'Channel::WebWidget', hmac_verified: true } }).verified).toBe(true);
    expect(customerOf({ ...base, meta: { ...base.meta, channel: 'Channel::Email' } }).verified).toBe(true);
    expect(customerOf({ ...base, meta: { ...base.meta, channel: 'Channel::WebWidget', hmac_verified: false } }).verified).toBe(false);
  });

  it('is never verified without an email', () => {
    expect(customerOf({ id: 55, meta: { sender: { id: 9, email: null }, channel: 'Channel::Email' } }).verified).toBe(false);
  });
});

describe('historyOf', () => {
  it('ends on the customer, without private notes or activity messages', () => {
    const history = historyOf([
      { id: 1, content: 'Hi', message_type: 0, private: false, created_at: 1 },
      { id: 2, content: 'Conversation assigned', message_type: 2, private: false, created_at: 2 },
      { id: 3, content: 'Magpie draft', message_type: 1, private: true, created_at: 3 },
      { id: 4, content: 'How can we help?', message_type: 1, private: false, created_at: 4 },
      { id: 5, content: 'Charged twice', message_type: 0, private: false, created_at: 5 },
      { id: 6, content: 'Looking now', message_type: 1, private: false, created_at: 6 },
    ]);
    expect(history).toEqual([
      { role: 'customer', content: 'Hi' },
      { role: 'agent', content: 'How can we help?' },
      { role: 'customer', content: 'Charged twice' },
    ]);
  });
});

describe('handleTurn with attributes', () => {
  const URGENCY: ConversationAttribute = {
    key: 'urgency',
    name: 'Urgency',
    description: 'How soon the customer needs help',
    purpose: 'routing',
    values: [
      { name: 'Low', description: '' },
      { name: 'High', description: '' },
    ],
    enabled: true,
  };

  async function setup(options: { detect?: BrainClient['detect']; custom?: Record<string, unknown>; failWrite?: boolean } = {}) {
    const { teamId } = await createTestTeam(db, { accountId: 4 });
    await saveSection(db, teamId, 'attributes', { items: [URGENCY] }, null);
    await publishTrain(db, teamId, { note: '', by: null });
    let failing = false;
    const written: Array<{ accountId: number; conversationId: number; attributes: Record<string, unknown> }> = [];
    const base = fakeApp({
      conversation: {
        id: 55,
        status: 'pending',
        custom_attributes: options.custom,
        meta: { sender: { id: 9, name: 'Maya', email: 'maya@example.com' }, channel: 'Channel::WebWidget', hmac_verified: true },
      },
    });
    const appClientFor = (token: string): AppClient => ({
      ...base.appClientFor(token),
      setConversationAttributes: async (accountId, conversationId, attributes) => {
        if (options.failWrite || failing) throw new Error('app down');
        written.push({ accountId, conversationId, attributes });
      },
    });
    const { brain, requests } = fakeBrain();
    const detect = options.detect ?? (async () => ({ values: { urgency: 'High' }, cost_usd: '0.0002' }));
    const detecting: BrainClient = { ...brain, detect };
    const run = (id = 'a1') => handleTurn({ db, encryptionKey: ENCRYPTION_KEY, appClientFor, brain: detecting }, { id, data: { teamId, conversationId: 55 } });
    return { teamId, written, requests, run, failNext: (value: boolean) => (failing = value) };
  }

  const stepOutput = async (name: string) => (await db.query('select output from agent.run_steps where name = $1', [name])).rows[0]?.output;

  it('a failed detection still answers the customer', async () => {
    const { requests, run } = await setup({
      detect: async () => {
        throw new Error('timeout');
      },
    });
    await run();
    expect(requests).toHaveLength(1);
    expect(await stepOutput('attributes')).toEqual({ values: {}, error: 'timeout' });
  });

  it('the turn writes values to the conversation without losing other attributes', async () => {
    const { written, run } = await setup({ custom: { order_id: '42' } });
    await run();
    expect(written).toEqual([{ accountId: 4, conversationId: 55, attributes: { order_id: '42', magpie_urgency: 'High' } }]);
    expect(await stepOutput('attributes')).toEqual({ values: { urgency: 'High' }, error: null });
    const saved = (await db.query('select attributes from agent.conversations')).rows[0];
    expect(saved.attributes).toEqual({ urgency: 'High' });
  });

  it('detection cost counts toward the run', async () => {
    const { run } = await setup();
    await run();
    const run0 = (await db.query('select cost_usd from agent.runs')).rows[0];
    expect(Number(run0.cost_usd)).toBeCloseTo(0.012 + 0.0002, 6);
    const step = (await db.query("select input from agent.run_steps where name = 'attributes'")).rows[0];
    expect(step.input).toEqual({ attributes: ['urgency'], costUsd: 0.0002 });
  });

  it('a failure writing to the app is recorded and does not stop the turn', async () => {
    const { requests, run } = await setup({ failWrite: true });
    await run();
    expect(requests).toHaveLength(1);
    expect(await stepOutput('attributes')).toEqual({ values: { urgency: 'High' }, error: null, writeError: 'app down' });
  });

  it('does not write again when the inbox already has the values', async () => {
    const { written, run } = await setup({ custom: { magpie_urgency: 'High' } });
    await run();
    expect(written).toHaveLength(0);
  });

  it('writes again on the next turn after a failed write', async () => {
    const { written, run, failNext } = await setup();
    failNext(true);
    await run('a1');
    expect(written).toHaveLength(0);
    failNext(false);
    await db.query('update agent.conversations set last_message_id = 0');
    await run('a2');
    expect(written).toHaveLength(1);
  });
});

const URGENCY: ConversationAttribute = {
  key: 'urgency',
  name: 'Urgency',
  description: 'How soon the customer needs help',
  purpose: 'routing',
  values: [
    { name: 'Urgent', description: 'Now' },
    { name: 'Low', description: 'Later' },
  ],
  enabled: true,
};

function urgentRule(action: RuleAction, field = 'attribute:urgency'): EscalationRule {
  return { id: 'r1', name: 'urgent', enabled: true, conditions: [{ field, op: 'is', value: 'Urgent' }], action };
}

async function publishRules(teamId: number, rules: EscalationRule[]) {
  await saveSection(db, teamId, 'attributes', { items: [URGENCY] }, null);
  await saveSection(db, teamId, 'escalation', { rules, guidance: [] }, null);
  await publishTrain(db, teamId, { note: '', by: null });
}

function urgentBrain(result: Partial<BrainTurnReply> = {}) {
  const made = fakeBrain(result);
  made.brain.detect = async () => ({ values: { urgency: 'Urgent' }, cost_usd: '0' });
  return made;
}

describe('handleTurn with escalation rules', () => {
  it('a matching rule hands off to its team with a priority and skips the brain', async () => {
    const { teamId } = await createTestTeam(db);
    await publishRules(teamId, [urgentRule({ kind: 'hand_off', team_id: 3, priority: 'urgent' })]);
    const { appClientFor, calls } = fakeApp({ teams: [{ id: 3, name: 'Billing' }] });
    const { brain, requests } = urgentBrain();
    await handleTurn({ db, encryptionKey: ENCRYPTION_KEY, appClientFor, brain }, { id: 'e1', data: { teamId, conversationId: 55 } });

    expect(calls.assigned).toEqual([{ conversationId: 55, teamId: 3 }]);
    expect(calls.priorities).toEqual(['urgent']);
    expect(calls.notes.map(note => note.content)).toEqual(['Magpie handed this to Billing: rule "urgent" matched (Urgency is Urgent).']);
    expect(calls.opened).toEqual([55]);
    expect(requests).toHaveLength(0);
    expect((await db.query('select count(*)::int as n from agent.drafts')).rows[0].n).toBe(0);
    const state = (await db.query('select last_message_id, handed_off from agent.conversations')).rows[0];
    expect(state).toEqual({ last_message_id: '3', handed_off: true });
    const step = (await db.query("select output from agent.run_steps where name = 'escalation'")).rows[0];
    expect(step.output).toEqual({ rule: { id: 'r1', name: 'urgent', because: 'Urgency is Urgent' }, skipped: [] });
  });

  it('hands off without a team when the team is gone', async () => {
    const { teamId } = await createTestTeam(db);
    await publishRules(teamId, [urgentRule({ kind: 'hand_off', team_id: 3, priority: null })]);
    const { appClientFor, calls } = fakeApp({ teams: [] });
    const { brain, requests } = urgentBrain();
    await handleTurn({ db, encryptionKey: ENCRYPTION_KEY, appClientFor, brain }, { id: 'e2', data: { teamId, conversationId: 55 } });

    expect(calls.assigned).toEqual([]);
    expect(calls.priorities).toEqual([]);
    expect(calls.notes.map(note => note.content)).toEqual([
      'Magpie handed this over: rule "urgent" matched (Urgency is Urgent). The team in this rule no longer exists, so no team was assigned.',
    ]);
    expect(requests).toHaveLength(0);
  });

  it('hands off with no team set in the rule', async () => {
    const { teamId } = await createTestTeam(db);
    await publishRules(teamId, [urgentRule({ kind: 'hand_off', team_id: null, priority: 'high' })]);
    const { appClientFor, calls } = fakeApp();
    await handleTurn({ db, encryptionKey: ENCRYPTION_KEY, appClientFor, brain: urgentBrain().brain }, { id: 'e3', data: { teamId, conversationId: 55 } });

    expect(calls.priorities).toEqual(['high']);
    expect(calls.notes.map(note => note.content)).toEqual(['Magpie handed this over: rule "urgent" matched (Urgency is Urgent).']);
  });

  it('stay_silent posts a note and opens a pending conversation for people', async () => {
    const { teamId } = await createTestTeam(db);
    await publishRules(teamId, [urgentRule({ kind: 'stay_silent' })]);
    const { appClientFor, calls } = fakeApp();
    const { brain, requests } = urgentBrain();
    await handleTurn({ db, encryptionKey: ENCRYPTION_KEY, appClientFor, brain }, { id: 'e4', data: { teamId, conversationId: 55 } });

    expect(calls.notes.map(note => note.content)).toEqual(['Magpie stayed out of this chat: rule "urgent" matched (Urgency is Urgent).']);
    expect(calls.opened).toEqual([55]);
    expect(calls.assigned).toEqual([]);
    expect(requests).toHaveLength(0);
    expect((await db.query('select handed_off from agent.conversations')).rows[0].handed_off).toBe(true);
  });

  it('stay_silent leaves a conversation that is already open as it is', async () => {
    const { teamId } = await createTestTeam(db);
    await publishRules(teamId, [urgentRule({ kind: 'stay_silent' })]);
    const conversation = { id: 55, status: 'open', meta: { sender: { id: 9, name: 'Maya' }, channel: 'Channel::WebWidget' } } as AppConversation;
    const { appClientFor, calls } = fakeApp({ conversation });
    await handleTurn({ db, encryptionKey: ENCRYPTION_KEY, appClientFor, brain: urgentBrain().brain }, { id: 'e4b', data: { teamId, conversationId: 55 } });
    expect(calls.notes).toHaveLength(1);
    expect(calls.opened).toEqual([]);
  });

  it.each([
    ['hand_off', { kind: 'hand_off', team_id: null, priority: null } as RuleAction],
    ['stay_silent', { kind: 'stay_silent' } as RuleAction],
  ])('a failed open after a %s rule is retried, and the note goes out once', async (_name, action) => {
    const { teamId } = await createTestTeam(db);
    await publishRules(teamId, [urgentRule(action)]);
    const failOpen = { times: 1 };
    const { appClientFor, calls } = fakeApp({ failOpen });
    const deps = { db, encryptionKey: ENCRYPTION_KEY, appClientFor, brain: urgentBrain().brain };
    await expect(handleTurn(deps, { id: 'r1', data: { teamId, conversationId: 55 } })).rejects.toThrow('app unavailable');
    expect((await db.query('select handed_off from agent.conversations')).rows[0]?.handed_off ?? false).toBe(false);

    await handleTurn(deps, { id: 'r2', data: { teamId, conversationId: 55 } });
    expect(calls.opened).toEqual([55]);
    expect(calls.notes).toHaveLength(1);
    expect((await db.query('select handed_off from agent.conversations')).rows[0].handed_off).toBe(true);
  });

  it('rules with unknown fields are listed in the step and the turn goes on to the brain', async () => {
    const { teamId } = await createTestTeam(db);
    await publishRules(teamId, [urgentRule({ kind: 'stay_silent' }, 'attribute:gone')]);
    const { appClientFor } = fakeApp();
    const { brain, requests } = urgentBrain();
    await handleTurn({ db, encryptionKey: ENCRYPTION_KEY, appClientFor, brain }, { id: 'e5', data: { teamId, conversationId: 55 } });

    expect(requests).toHaveLength(1);
    const step = (await db.query("select output from agent.run_steps where name = 'escalation'")).rows[0];
    expect(step.output).toEqual({ rule: null, skipped: [{ id: 'r1', name: 'urgent', unknownFields: ['attribute:gone'] }] });
  });

  it('a rule on the channel matches the inbox channel type', async () => {
    const { teamId } = await createTestTeam(db);
    await saveSection(db, teamId, 'escalation', { rules: [urgentRule({ kind: 'stay_silent' }, 'channel')].map(r => ({ ...r, conditions: [{ field: 'channel', op: 'is' as const, value: 'Channel::WebWidget' }] })), guidance: [] }, null);
    await publishTrain(db, teamId, { note: '', by: null });
    const { appClientFor, calls } = fakeApp();
    await handleTurn({ db, encryptionKey: ENCRYPTION_KEY, appClientFor, brain: fakeBrain().brain }, { id: 'e6', data: { teamId, conversationId: 55 } });
    expect(calls.notes[0]!.content).toBe('Magpie stayed out of this chat: rule "urgent" matched (Channel is Website).');
  });

  it('Magpie hands off to the team it named, in Auto mode only', async () => {
    const handoff = { reason: 'refund', team: 'Billing' };
    const teams = [{ id: 3, name: 'Billing' }];
    const draftTeam = (await createTestTeam(db)).teamId;
    const draft = fakeApp({ teams });
    const first = fakeBrain({ handoff });
    await handleTurn({ db, encryptionKey: ENCRYPTION_KEY, appClientFor: draft.appClientFor, brain: first.brain }, { id: 'e7', data: { teamId: draftTeam, conversationId: 55 } });
    expect(draft.calls.assigned).toEqual([]);
    expect(first.requests[0]?.train?.handoff_teams).toEqual(['Billing']);

    await db.query("update agent.teams set mode = 'auto' where id = $1", [draftTeam]);
    await db.query('truncate agent.conversations');
    const auto = fakeApp({ teams });
    const canSend = (token: string): AppClient => ({ ...auto.appClientFor(token), sendReply: async () => undefined });
    const second = fakeBrain({ handoff, reply: null, proposals: [] });
    await handleTurn({ db, encryptionKey: ENCRYPTION_KEY, appClientFor: canSend, brain: second.brain }, { id: 'e8', data: { teamId: draftTeam, conversationId: 55 } });
    expect(auto.calls.assigned).toEqual([{ conversationId: 55, teamId: 3 }]);
  });

  it('a hand-off with no team posts a note without a team and assigns nothing', async () => {
    const { teamId } = await createTestTeam(db);
    const { appClientFor, calls } = fakeApp();
    const { brain } = fakeBrain({ handoff: { reason: 'refund', team: null } });
    await handleTurn({ db, encryptionKey: ENCRYPTION_KEY, appClientFor, brain }, { id: 'n1', data: { teamId, conversationId: 55 } });
    expect(calls.assigned).toEqual([]);
    expect(calls.notes[0]!.content).not.toContain('null');
    expect(calls.notes[0]!.content).toContain('Suggested handoff: refund');
  });
});

describe('handleTurn with procedures', () => {
  const procedure = (id: string, inbox_ids: number[] | 'all', title = 'Refund request') => ({
    id,
    title,
    when: 'A customer asks for a refund',
    steps: [{ id: 's1', kind: 'instruction' as const, text: 'Say sorry' }],
    enabled: true,
    inbox_ids,
  });

  it('sends only the procedures for its inbox and records the one used', async () => {
    const { teamId } = await createTestTeam(db);
    await saveSection(db, teamId, 'procedures', { items: [procedure('all', 'all'), procedure('web', [1]), procedure('other', [2])] }, null);
    await publishTrain(db, teamId, { note: '', by: null });
    await db.query("insert into agent.inbox_settings (team_id, inbox_id, mode, enabled) values ($1, 1, 'draft', true)", [teamId]);
    const { appClientFor } = fakeApp();
    const { brain, requests } = fakeBrain({ procedure: { id: 'all', title: 'Refund request' } });
    await handleTurn({ db, encryptionKey: ENCRYPTION_KEY, appClientFor, brain }, { id: 'p1', data: { teamId, conversationId: 55, inboxId: 1 } });
    expect(requests[0]!.train!.procedures.map(p => p.id)).toEqual(['all', 'web']);
    expect(requests[0]!.train!.procedures[0]).toEqual({ id: 'all', title: 'Refund request', when: 'A customer asks for a refund', steps: [{ id: 's1', kind: 'instruction', text: 'Say sorry' }] });
    const output = (await db.query("select output from agent.run_steps where name = 'brain'")).rows[0].output;
    expect(output.procedure).toBe('Refund request');
  });

  it('records no procedure when the brain used none', async () => {
    const { teamId } = await createTestTeam(db);
    const { appClientFor } = fakeApp();
    await handleTurn({ db, encryptionKey: ENCRYPTION_KEY, appClientFor, brain: fakeBrain().brain }, { id: 'p2', data: { teamId, conversationId: 55 } });
    const output = (await db.query("select output from agent.run_steps where name = 'brain'")).rows[0].output;
    expect(output.procedure).toBeNull();
  });
});

describe('handleTurn records uses', () => {
  const uses = async () => (await db.query('select kind, item_id from agent.item_uses order by kind, item_id')).rows;

  it('records the guidelines, procedure and sources a reply used', async () => {
    const { teamId } = await createTestTeam(db);
    await saveSection(db, teamId, 'guidance', { items: [{ id: 'g1', category: 'other', title: 'Be brief', text: 'Short.', enabled: true, ...POLICY_DEFAULTS }] }, null);
    await publishTrain(db, teamId, { note: '', by: null });
    const { appClientFor } = fakeApp();
    const { brain, requests } = fakeBrain({
      guidance: ['g1'],
      procedure: { id: 'p1', title: 'Refund' },
      sources: [{ id: '12', title: 'Refunds', url: null }],
    });
    await handleTurn({ db, encryptionKey: ENCRYPTION_KEY, appClientFor, brain }, { id: 'u1', data: { teamId, conversationId: 55 } });
    expect(requests[0]!.train!.guidance[0]!.id).toBe('g1');
    expect(await uses()).toEqual([
      { kind: 'guidance', item_id: 'g1' },
      { kind: 'procedure', item_id: 'p1' },
      { kind: 'source', item_id: '12' },
      { kind: 'tool', item_id: 'list_recent_charges' },
    ]);
  });

  it('records each distinct tool once, counting a team tool as call_linear', async () => {
    const { teamId } = await createTestTeam(db);
    const { appClientFor } = fakeApp();
    const { brain } = fakeBrain({
      tools: [
        { name: 'propose_refund', arguments: {} },
        { name: 'linear_search_issues', arguments: {} },
        { name: 'propose_refund', arguments: {} },
      ],
    });
    await handleTurn({ db, encryptionKey: ENCRYPTION_KEY, appClientFor, brain }, { id: 'u6', data: { teamId, conversationId: 55 } });
    expect(await uses()).toEqual([
      { kind: 'tool', item_id: 'call_linear' },
      { kind: 'tool', item_id: 'propose_refund' },
    ]);
  });

  // A db whose writes to the stats table fail; everything else works.
  const dbWithoutStats = (): Db =>
    new Proxy(db, {
      get: (target, prop) => {
        if (prop !== 'query') return Reflect.get(target, prop);
        return (sql: unknown, ...rest: unknown[]) =>
          String(sql).includes('agent.item_uses')
            ? Promise.reject(new Error('stats table unavailable'))
            : (target.query as (...args: unknown[]) => Promise<unknown>)(sql, ...rest);
      },
    });

  it('a failed stats write does not fail the brain turn', async () => {
    const { teamId } = await createTestTeam(db);
    const { appClientFor, calls } = fakeApp();
    const { brain } = fakeBrain({ guidance: ['g1'] });
    await expect(
      handleTurn({ db: dbWithoutStats(), encryptionKey: ENCRYPTION_KEY, appClientFor, brain }, { id: 'u5', data: { teamId, conversationId: 55 } }),
    ).resolves.not.toThrow();
    expect(calls.notes).toHaveLength(1);
  });

  it('a failed stats write does not fail a rule hand-off', async () => {
    const { teamId } = await createTestTeam(db);
    await publishRules(teamId, [urgentRule({ kind: 'stay_silent' })]);
    const { appClientFor, calls } = fakeApp();
    await expect(
      handleTurn(
        { db: dbWithoutStats(), encryptionKey: ENCRYPTION_KEY, appClientFor, brain: urgentBrain().brain },
        { id: 'u6', data: { teamId, conversationId: 55 } },
      ),
    ).resolves.not.toThrow();
    expect(calls.notes).toHaveLength(1);
  });

  it('records the rule that matched', async () => {
    const { teamId } = await createTestTeam(db);
    await publishRules(teamId, [urgentRule({ kind: 'stay_silent' })]);
    const { appClientFor } = fakeApp();
    await handleTurn({ db, encryptionKey: ENCRYPTION_KEY, appClientFor, brain: urgentBrain().brain }, { id: 'u2', data: { teamId, conversationId: 55 } });
    expect(await uses()).toEqual([{ kind: 'rule', item_id: 'r1' }]);
  });

  it('sends channel email for an email inbox and chat otherwise', async () => {
    const { teamId } = await createTestTeam(db);
    const email = fakeApp({
      conversation: { id: 55, status: 'pending', meta: { sender: { id: 9, name: 'Maya', email: 'maya@example.com' }, channel: 'Channel::Email' } },
    });
    const first = fakeBrain();
    await handleTurn({ db, encryptionKey: ENCRYPTION_KEY, appClientFor: email.appClientFor, brain: first.brain }, { id: 'u3', data: { teamId, conversationId: 55 } });
    expect(first.requests[0]!.channel).toBe('email');

    await db.query('update agent.conversations set last_message_id = 0');
    const chat = fakeBrain();
    await handleTurn({ db, encryptionKey: ENCRYPTION_KEY, appClientFor: fakeApp().appClientFor, brain: chat.brain }, { id: 'u4', data: { teamId, conversationId: 55 } });
    expect(chat.requests[0]!.channel).toBe('chat');
  });
});

describe('handleTurn copies labels', () => {
  async function run(brainResult: Partial<BrainTurnReply>, options: Parameters<typeof fakeApp>[0] = {}) {
    const { teamId } = await createTestTeam(db);
    const { appClientFor, calls } = fakeApp(options);
    const { brain } = fakeBrain(brainResult);
    await handleTurn({ db, encryptionKey: ENCRYPTION_KEY, appClientFor, brain }, { id: 'l1', data: { teamId, conversationId: 55 } });
    return calls;
  }

  it("adds the brain's labels", async () => {
    const calls = await run({ labels: ['refund'] });
    expect(calls.labelWrites).toEqual([['refund']]);
    const step = (await db.query("select output from agent.run_steps where name = 'labels'")).rows[0];
    expect(step.output).toEqual({ added: ['refund'] });
  });

  it('keeps labels a teammate added', async () => {
    const calls = await run({ labels: ['refund'] }, { labels: ['vip'] });
    expect(calls.labelWrites).toEqual([['refund', 'vip']]);
  });

  it('skips the write when nothing is new', async () => {
    const calls = await run({ labels: ['refund'] }, { labels: ['refund'] });
    expect(calls.labelWrites).toEqual([]);
  });

  it('labels a rule hand-off', async () => {
    const { teamId } = await createTestTeam(db);
    await publishRules(teamId, [urgentRule({ kind: 'hand_off', team_id: null, priority: null })]);
    const { appClientFor, calls } = fakeApp({ labels: ['vip'] });
    const { brain } = urgentBrain();
    await handleTurn({ db, encryptionKey: ENCRYPTION_KEY, appClientFor, brain }, { id: 'l2', data: { teamId, conversationId: 55 } });
    expect(calls.labelWrites).toEqual([['needs-human', 'vip']]);
  });

  it('a label failure never fails the turn', async () => {
    const { teamId } = await createTestTeam(db);
    const { appClientFor } = fakeApp({ failLabels: true });
    const { brain } = fakeBrain({ labels: ['refund'] });
    await handleTurn({ db, encryptionKey: ENCRYPTION_KEY, appClientFor, brain }, { id: 'l3', data: { teamId, conversationId: 55 } });
    expect((await latestDraft(db, teamId, 55))?.reply).toContain('two charges');
    const step = (await db.query("select output from agent.run_steps where name = 'labels'")).rows[0];
    expect(step.output).toEqual({ error: 'labels unavailable' });
  });
});
