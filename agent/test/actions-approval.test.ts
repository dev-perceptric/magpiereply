import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { answer, propose, type ActionPass } from '../src/actions/gate.js';
import { actionsIn, eventsOf, move, type Action } from '../src/actions/store.js';
import type { AppsDeps } from '../src/apps.js';
import type { AppClient } from '../src/chatwoot.js';
import type { Db } from '../src/db.js';
import { createHttpApp } from '../src/http.js';
import { sweepActions } from '../src/jobs/action-sweep.js';
import { setFlag } from '../src/trust.js';
import { connectStripe, fakeStripe } from './fake-stripe.js';
import { createTestTeam, ENCRYPTION_KEY, freshDb, INTERNAL_KEY, QUIET_APP } from './helpers.js';

const ACCOUNT = 4;
const T0 = Math.floor(Date.UTC(2026, 11, 20, 9, 0) / 1000);
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

const DANA = { id: 1, name: 'Dana', admin: true, team_ids: [] };
const SAM = { id: 2, name: 'Sam', admin: false, team_ids: [4, 9] };
const LEE = { id: 3, name: 'Lee', admin: false, team_ids: [9] };

let db: Db;
let teamId: number;
let stripe: ReturnType<typeof fakeStripe>;
let deps: AppsDeps;
let start: Date;
// What reached the conversation, in order, and which app calls fail.
let sent: string[];
let failing: Set<string>;
let app: AppClient;

const at = (ms: number) => new Date(start.getTime() + ms);
const current = async (): Promise<Action> => (await actionsIn(db, teamId, 55))[0]!;
const sweep = (now: Date) => sweepActions({ db, encryptionKey: ENCRYPTION_KEY, appClientFor: () => app, apps: { publicUrl: '', env: {}, fetch: stripe.fetch } }, now);
const toCustomer = () => sent.filter(line => line.startsWith('customer:'));

async function request(path: string, body: object, account = ACCOUNT) {
  const http = createHttpApp({
    db,
    encryptionKey: ENCRYPTION_KEY,
    enqueueTurn: async () => true,
    healthCheck: async () => undefined,
    apps: { publicUrl: '', env: {}, fetch: stripe.fetch, publicAppUrl: 'https://app.example.com' },
    internal: {
      internalApiKey: INTERNAL_KEY,
      publicUrl: '',
      enqueueRead: async () => undefined,
      enqueueSync: async () => undefined,
      enqueueReplay: async () => undefined,
      enqueueQuestions: async () => undefined,
      apps: { publicUrl: '', env: {}, fetch: stripe.fetch },
    },
  });
  const response = await http.request(`/internal/accounts/${account}/${path}`, {
    method: 'POST',
    headers: { authorization: `Bearer ${INTERNAL_KEY}`, 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
  return { status: response.status, body: (await response.json()) as any };
}

async function click(decision: string, actor: object = DANA, change: object = {}) {
  const action = await current();
  return request(`actions/${action.id}/${decision}`, { conversation_id: 55, fingerprint: action.fingerprint, actor, ...change });
}

beforeEach(async () => {
  db ??= await freshDb();
  await db.query('truncate agent.teams restart identity cascade');
  await db.query('update agent.flags set value = false');
  ({ teamId } = await createTestTeam(db, { accountId: ACCOUNT }));
  await db.query('update agent.teams set refunds_enabled = true, refund_team_id = 4 where id = $1', [teamId]);
  await db.query("insert into agent.runs (team_id, conversation_id, job_id, attempt) values ($1, 55, 'job', 1)", [teamId]);
  await connectStripe(db, teamId);
  stripe = fakeStripe({ payments: [{ id: 'pi_1', amount: 3400, created: T0 }, { id: 'pi_2', amount: 3400, created: T0 + 60 }] });
  deps = { db, encryptionKey: ENCRYPTION_KEY, publicUrl: '', env: {}, fetch: stripe.fetch };
  sent = [];
  failing = new Set();
  const record = (name: string, line: (value: any) => string) => async (_account: number, _conversation: number, value?: unknown) => {
    if (failing.has(name)) throw new Error(`${name} failed`);
    sent.push(line(value));
  };
  app = {
    createPrivateNote: record('note', value => `note: ${value}`),
    sendReply: record('reply', value => `customer: ${value}`),
    assignTeam: record('assign', value => `team ${value}`),
    ...QUIET_APP,
    setPriority: record('priority', value => `priority ${value}`),
    openConversation: record('open', () => 'open'),
    listMessages: async () => sent.map((line, id) => ({ id, content: line.replace(/^\w+: /, ''), message_type: 1, private: line.startsWith('note'), created_at: Date.now() / 1000 })),
  } as unknown as AppClient;

  // The clock of a click is the real one, so everything counts from now.
  start = new Date();
  const pass: ActionPass = { teamId, conversationId: 55, runId: 1, email: 'maya@example.com', messageId: 10, handoffTeam: null };
  await propose(deps, pass, 'pi_2', start);
  await move(db, (await current()).id, { from: 'awaiting_customer', to: 'awaiting_approval', actor: 'customer', now: start, nextCheckAt: at(4 * HOUR) });
});
afterAll(async () => db?.end());

describe('who can decide', () => {
  it('shows the card to everyone and the buttons to administrators and the refund team', async () => {
    for (const [actor, mayDecide] of [[DANA, true], [SAM, true], [LEE, false]] as const) {
      const { body } = await request('actions/list', { conversation_id: 55, actor });
      expect(body.actions).toMatchObject([{ status: 'awaiting_approval', amount: '$34.00', can_decide: mayDecide, stripe_url: 'https://dashboard.stripe.com/payments/pi_2' }]);
    }
    expect((await request('actions/list', { conversation_id: 56, actor: DANA })).body.actions).toEqual([]);
    expect((await request('actions/list', { conversation_id: 55, actor: DANA }, 99)).body.actions).toEqual([]);
  });

  it('refuses everyone else, whatever they click', async () => {
    for (const decision of ['approve', 'reject', 'done', 'cancel', 'try_again']) expect((await click(decision, LEE)).status).toBe(403);
    await db.query('update agent.teams set refund_team_id = null');
    expect((await click('approve', SAM)).status).toBe(403);
    expect((await current()).status).toBe('awaiting_approval');
  });

  it("refuses another conversation's refund, an old card and an unknown decision", async () => {
    expect((await click('approve', DANA, { conversation_id: 56 })).status).toBe(404);
    expect(await click('approve', DANA, { fingerprint: 'old' })).toMatchObject({ status: 409, body: { error: 'This changed. Take another look.' } });
    expect((await click('refund')).status).toBe(404);
    expect((await click('approve', DANA, { customer_message: '  ' })).status).toBe(422);
  });
});

describe('approving', () => {
  it('lets one of ten through and names them to the rest', async () => {
    const clicks = await Promise.all(Array.from({ length: 10 }, (_, id) => click('approve', { ...DANA, id: id + 1 })));
    expect(clicks.filter(result => result.status === 200)).toHaveLength(1);
    expect(clicks.filter(result => result.body.error === 'Dana already approved this.')).toHaveLength(9);
    expect((await eventsOf(db, (await current()).id)).filter(event => event.to === 'by_hand')).toHaveLength(1);
  });

  it('never approves a payment that was refunded or disputed in the meantime', async () => {
    stripe.state.payments[1]!.disputed = true;
    expect((await click('approve')).body.action).toMatchObject({ status: 'blocked', reason: expect.stringContaining('disputed') });
    await sweep(at(MINUTE));
    expect(sent.join('\n')).toContain('stopped. One of the payments is disputed');
    expect(toCustomer()).toEqual([]);
  });

  it('changes nothing while Stripe is down, refunds are paused or turned off', async () => {
    stripe.state.down = 2;
    expect((await click('approve')).status).toBe(503);
    await setFlag(db, 'actions_paused', true);
    expect((await click('approve')).body.error).toBe('Refunds are paused right now.');
    await setFlag(db, 'actions_paused', false);
    await db.query('update agent.teams set refunds_enabled = false');
    expect((await click('approve')).status).toBe(409);
    expect((await current()).status).toBe('awaiting_approval');
    expect((await click('reject')).body.action.status).toBe('rejected');
  });
});

describe('a refund made by hand', () => {
  it('tells the customer once, only after Stripe shows it', async () => {
    await click('approve', DANA, { customer_message: 'Done, Maya!' });
    await sweep(at(3 * MINUTE));
    await sweep(at(11 * MINUTE));
    expect((await current()).status).toBe('by_hand');
    expect(toCustomer()).toEqual([]);
    stripe.refund('pi_2');
    await sweep(at(61 * MINUTE));
    expect((await current()).status).toBe('succeeded');
    await sweep(at(62 * MINUTE));
    expect(toCustomer()).toEqual(['customer: Done, Maya!']);
  });

  it("answers the teammate's own check right away", async () => {
    await click('approve');
    expect((await click('done')).body.error).toContain("doesn't show a refund yet");
    const partial = stripe.refund('pi_2', { amount: 1000 });
    expect((await click('done')).body.error).toContain('$10.00 of $34.00');
    expect((await click('cancel')).status).toBe(409);
    partial.amount = 3400;
    expect((await click('done')).body.action.status).toBe('succeeded');
  });

  it('knows when the other payment was refunded instead', async () => {
    await click('approve');
    stripe.refund('pi_1');
    expect((await click('done')).body.action).toMatchObject({ status: 'already_done' });
  });

  it('takes an approval back, unless the refund is already there', async () => {
    await click('approve');
    expect((await click('cancel')).body.action).toMatchObject({ status: 'awaiting_approval', decided_by: null });
    await click('approve');
    stripe.refund('pi_2');
    expect((await click('cancel')).body.action.status).toBe('succeeded');
  });

  it('chases one nobody made, gives up after 8 days, and can be tried again', async () => {
    await click('approve');
    for (const hours of [1, 5, 25, 26, 49, 73]) await sweep(at(hours * HOUR));
    expect(sent.filter(line => line.includes('was approved a day ago'))).toHaveLength(1);
    await sweep(at(8 * DAY + HOUR));
    expect((await current()).status).toBe('failed');
    expect((await click('try_again')).body.action.status).toBe('by_hand');
    expect(toCustomer()).toEqual([]);
  });

  it('follows a slow refund to the end, and notices when the bank sends one back', async () => {
    await click('approve');
    const refund = stripe.refund('pi_2', { status: 'pending' });
    expect((await click('done')).body.action.status).toBe('settling');
    refund.status = 'succeeded';
    await sweep(at(2 * HOUR));
    expect((await current()).status).toBe('succeeded');
    refund.status = 'failed';
    await sweep(at(8 * DAY));
    expect(await current()).toMatchObject({ status: 'failed', reason: expect.stringContaining('came back') });
    await sweep(at(8 * DAY + MINUTE));
    expect(toCustomer()).toHaveLength(1);
    expect(sent.at(-1)).toContain("doesn't have the money");
  });
});

describe('waiting for people', () => {
  it('reminds after 4 hours, urges after a day, and expires loudly after 3', async () => {
    for (const minutes of [60, 239, 241, 242, 24 * 60 + 1, 24 * 60 + 2, 71 * 60]) await sweep(at(minutes * MINUTE));
    expect(sent.filter(line => line.startsWith('note'))).toEqual([expect.stringContaining('still needs a decision'), expect.stringContaining('waited a day')]);
    expect(sent).toContain('priority high');
    await sweep(at(72 * HOUR + MINUTE));
    expect((await current()).status).toBe('expired');
    expect(sent.at(-1)).toContain("The customer hasn't been told");
    expect(sent).toContain('priority urgent');
    expect((await click('approve')).status).toBe(409);
  });

  it('says it once after a long outage, instead of every missed reminder', async () => {
    await sweep(at(10 * DAY));
    expect(sent.filter(line => line.startsWith('note'))).toHaveLength(1);
  });

  it('drops a question the customer never answered, without a message', async () => {
    await db.query("update agent.actions set status = 'awaiting_customer', next_check_at = $1", [at(7 * DAY)]);
    await sweep(at(7 * DAY - MINUTE));
    expect((await current()).status).toBe('awaiting_customer');
    await sweep(at(7 * DAY + MINUTE));
    expect((await current()).status).toBe('expired');
    expect(sent).toEqual([]);
  });

  it('does nothing while refunds are paused, and carries on after', async () => {
    await setFlag(db, 'actions_paused', true);
    await sweep(at(5 * HOUR));
    expect(sent).toEqual([]);
    await setFlag(db, 'actions_paused', false);
    await sweep(at(6 * HOUR));
    expect(sent.at(-1)).toContain('still needs a decision');
  });
});

it('opens the conversation for the refund team as soon as the customer says yes', async () => {
  const action = await current();
  await db.query("update agent.actions set status = 'awaiting_customer', asked_message_id = 11 where id = $1", [action.id]);
  await answer(deps, { teamId, conversationId: 55, runId: 1, email: 'maya@example.com', messageId: 12, handoffTeam: null }, 'yes', start);
  await sweep(at(MINUTE));
  expect(sent).toEqual(['team 4', 'open', expect.stringContaining('needs approval: $34.00')]);
});

it("clears the customer's details and keeps the record of the money", async () => {
  await click('approve');
  await request('shopify/customer-redact', { email: 'maya@example.com', conversation_ids: [55] });
  const action = await current();
  expect(action).toMatchObject({ customerEmail: null, details: {}, customerMessage: '', amountMinor: 3400, status: 'by_hand', decidedByName: 'Dana' });
  stripe.refund('pi_2');
  await sweep(at(3 * MINUTE));
  expect((await current()).status).toBe('succeeded');
  expect(sent).toEqual([expect.stringContaining('is done. Stripe shows it as re_1.')]);
});

describe('telling people', () => {
  beforeEach(async () => {
    stripe.state.refunds.length = 0;
    await click('approve');
    stripe.refund('pi_2');
    failing.add('reply');
    await click('done');
  });

  it('sends a message that failed again, and does not send one that got through twice', async () => {
    await sweep(at(MINUTE));
    expect(toCustomer()).toEqual([]);
    // The app saved it, and the answer got lost on the way back.
    sent.push(`customer: ${(await current()).customerMessage}`);
    failing.clear();
    await sweep(at(3 * MINUTE));
    await sweep(at(10 * MINUTE));
    expect(toCustomer()).toHaveLength(1);
  });

  it('asks a person to send it after five tries', async () => {
    for (const minutes of [1, 3, 9, 25, 90, 91, 200]) await sweep(at(minutes * MINUTE));
    expect(sent.filter(line => line.includes("couldn't send the customer this message"))).toHaveLength(1);
    expect((await current()).status).toBe('succeeded');
  });
});
