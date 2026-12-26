import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { answer, propose, recheck, type ActionPass } from '../src/actions/gate.js';
import { actionsIn, claimMessages, eventsOf, markAsked, move, type Action } from '../src/actions/store.js';
import { readStripe } from '../src/actions/stripe-read.js';
import { actionsForTurn, finishReply, PASS_LABEL, type TurnContext } from '../src/actions/turn.js';
import type { AppsDeps } from '../src/apps.js';
import type { Db } from '../src/db.js';
import { createHttpApp } from '../src/http.js';
import { openPass, signPass } from '../src/pass.js';
import { setFlag } from '../src/trust.js';
import { connectStripe, fakeStripe, type FakePayment } from './fake-stripe.js';
import { createTestTeam, ENCRYPTION_KEY, freshDb } from './helpers.js';

const NOW = new Date('2026-12-26T12:00:00Z');
const T0 = Math.floor(Date.UTC(2026, 11, 20, 9, 0) / 1000);
const PAIR: FakePayment[] = [
  { id: 'pi_1', amount: 3400, created: T0 },
  { id: 'pi_2', amount: 3400, created: T0 + 60 },
];

let db: Db;
let teamId: number;
let stripe: ReturnType<typeof fakeStripe>;
let deps: AppsDeps;

const pass = (change: Partial<ActionPass> = {}): ActionPass => ({ teamId, conversationId: 55, runId: 1, email: 'maya@example.com', messageId: 10, handoffTeam: 'Billing', ...change });

function use(payments: FakePayment[], customers?: Record<string, string>) {
  stripe = fakeStripe({ payments, customers });
  deps = { db, encryptionKey: ENCRYPTION_KEY, publicUrl: 'https://agent.example.com', env: {}, fetch: stripe.fetch };
}

beforeEach(async () => {
  db ??= await freshDb();
  await db.query('truncate agent.teams restart identity cascade');
  await db.query('update agent.flags set value = false');
  ({ teamId } = await createTestTeam(db));
  await db.query('update agent.teams set refunds_enabled = true, refund_team_id = 4 where id = $1', [teamId]);
  await db.query("insert into agent.runs (team_id, conversation_id, job_id, attempt) values ($1, 55, 'job', 1)", [teamId]);
  await connectStripe(db, teamId);
  use(PAIR);
});
afterAll(async () => db?.end());

const saved = () => actionsIn(db, teamId, 55);
const proposed = async (): Promise<Action> => {
  await propose(deps, pass(), 'pi_2', NOW);
  return (await saved())[0]!;
};
const asked = async (): Promise<Action> => {
  const action = await proposed();
  await markAsked(db, action.id, 11, 1);
  return action;
};

describe('proposing a refund', () => {
  it('saves a true duplicate and asks for the exact amount', async () => {
    const result = await propose(deps, pass(), 'pi_2', NOW);
    expect(result.say).toContain('second $34.00 charge from Dec 20, 2026');
    expect(result.handoff).toBeUndefined();
    expect(await saved()).toMatchObject([{ targetId: 'pi_2', originalId: 'pi_1', amountMinor: 3400, status: 'awaiting_customer', details: { warnings: [] } }]);
  });

  it('returns the same action when the turn runs again or another conversation asks', async () => {
    const first = await propose(deps, pass(), 'pi_2', NOW);
    expect((await propose(deps, pass(), 'pi_2', NOW)).action?.id).toBe(first.action?.id);
    expect((await propose(deps, pass({ conversationId: 56 }), 'pi_2', NOW)).action?.id).toBe(first.action?.id);
  });

  it("says nothing about another customer's refund", async () => {
    await proposed();
    const other = await propose(deps, pass({ email: 'sam@example.com' }), 'pi_2', NOW);
    expect(other).toEqual({ error: 'not_a_duplicate', say: "That charge isn't a duplicate on this account." });
  });

  it.each([
    ['another amount', { amount: 3500 }],
    ['another currency', { currency: 'eur' }],
    ['another order', { description: 'Order 2' }],
    ['more than a day later', { created: T0 + 86_401 }],
    ["another customer's", { customer: 'cus_sam' }],
  ])('refuses a payment that is %s', async (_, change) => {
    use([PAIR[0]!, { ...PAIR[1]!, ...change }], { cus_maya: 'maya@example.com', cus_sam: 'sam@example.com' });
    expect((await propose(deps, pass(), 'pi_2', NOW)).error).toBe('not_a_duplicate');
    expect(await saved()).toEqual([]);
  });

  it('refuses the first of the pair, and the first of two in the same second', async () => {
    expect((await propose(deps, pass(), 'pi_1', NOW)).error).toBe('not_a_duplicate');
    use([PAIR[0]!, { ...PAIR[1]!, created: T0 }]);
    expect((await propose(deps, pass(), 'pi_1', NOW)).error).toBe('not_a_duplicate');
    expect((await propose(deps, pass(), 'pi_2', NOW)).action).toBeDefined();
  });

  it('says when it was already refunded, without a new action', async () => {
    stripe.refund('pi_2', { created: T0 + 86_400 });
    expect((await propose(deps, pass(), 'pi_2', NOW)).say).toContain('already refunded on Dec 21, 2026');
    expect(await saved()).toEqual([]);
  });

  it('hands partly refunded, disputed and three-decimal payments to the refund team', async () => {
    stripe.refund('pi_2', { amount: 1000 });
    expect((await propose(deps, pass(), 'pi_2', NOW)).handoff).toMatchObject({ team: 'Billing', reason: expect.stringContaining('partly refunded') });
    use([PAIR[0]!, { ...PAIR[1]!, disputed: true }]);
    expect((await propose(deps, pass(), 'pi_2', NOW)).handoff?.reason).toContain('pay them twice');
    use(PAIR.map(payment => ({ ...payment, currency: 'kwd' })));
    expect((await propose(deps, pass(), 'pi_2', NOW)).handoff?.reason).toContain('KWD 3.400');
    expect(await saved()).toEqual([]);
  });

  it('hands off when refunds are off, paused, or Stripe is down', async () => {
    stripe.state.down = 2;
    expect((await propose(deps, pass(), 'pi_2', NOW)).handoff?.reason).toContain("couldn't be read");
    await setFlag(db, 'actions_paused', true);
    expect((await propose(deps, pass(), 'pi_2', NOW)).handoff).toBeDefined();
    await setFlag(db, 'actions_paused', false);
    await db.query('update agent.teams set refunds_enabled = false');
    expect((await propose(deps, pass(), 'pi_2', NOW)).handoff).toBeDefined();
    expect(await saved()).toEqual([]);
  });

  it('hands off a payment a person already said no to, and a third refund in 30 days', async () => {
    const action = await proposed();
    await move(db, action.id, { from: 'awaiting_customer', to: 'rejected', actor: 'Dana', now: NOW });
    expect((await propose(deps, pass(), 'pi_2', NOW)).handoff?.reason).toContain('ended as rejected');
    await db.query("update agent.actions set status = 'succeeded', target_id = 'pi_old_1'");
    await db.query(
      `insert into agent.actions (team_id, conversation_id, kind, target_id, original_id, amount_minor, currency, customer_email, fingerprint, status, proposed_message_id, customer_message, status_since, created_at)
       values ($1, 50, 'stripe_refund', 'pi_old_2', 'pi_old_0', 100, 'usd', 'maya@example.com', 'x', 'already_done', 1, '', $2, $2)`,
      [teamId, NOW],
    );
    expect((await propose(deps, pass(), 'pi_2', NOW)).handoff?.reason).toContain('had 2 refunds');
  });

  it('warns the approver about different orders and a third matching payment', async () => {
    use([{ ...PAIR[0]!, metadata: { order_id: 'A1' } }, { ...PAIR[1]!, metadata: { order_id: 'A2' } }, { id: 'pi_3', amount: 3400, created: T0 + 120 }]);
    expect((await proposed()).details.warnings).toEqual(['The payments have different order numbers: A1 and A2.', 'There are 3 matching payments. This refunds one of them.']);
  });
});

describe("the customer's answer", () => {
  it('counts only after the question reached them', async () => {
    const action = await proposed();
    expect((await answer(deps, pass({ messageId: 12 }), 'yes', NOW)).error).toBe('nothing_asked');
    await markAsked(db, action.id, 11, 1);
    expect((await answer(deps, pass({ messageId: 10 }), 'yes', NOW)).error).toBe('nothing_asked');
    expect((await answer(deps, pass({ messageId: 12, email: 'sam@example.com' }), 'yes', NOW)).error).toBe('nothing_asked');
    expect((await answer(deps, pass({ messageId: 12 }), 'yes', NOW)).action?.status).toBe('awaiting_approval');
    expect((await saved())[0]).toMatchObject({ answeredMessageId: 12, status: 'awaiting_approval' });
  });

  it('tells the refund team once, however often the customer says yes', async () => {
    await asked();
    await answer(deps, pass({ messageId: 12 }), 'yes', NOW);
    expect((await answer(deps, pass({ messageId: 13 }), 'yes', NOW)).say).toContain('within one business day');
    const messages = await claimMessages(db, NOW);
    expect(messages).toMatchObject([{ audience: 'team', assignTeamId: 4 }]);
    expect(messages[0]!.content).toContain('Dec 20, 2026 at 09:00 UTC and Dec 20, 2026 at 09:01 UTC');
  });

  it('stops for a no, before or after the yes, and leaves it to people once approved', async () => {
    const action = await asked();
    await answer(deps, pass({ messageId: 12 }), 'yes', NOW);
    expect((await answer(deps, pass({ messageId: 13 }), 'no', NOW)).action?.status).toBe('declined');
    expect((await eventsOf(db, action.id)).map(event => event.to)).toEqual(['awaiting_customer', 'awaiting_approval', 'declined']);

    const again = await asked();
    await move(db, again.id, { from: 'awaiting_customer', to: 'by_hand', actor: 'Dana', now: NOW });
    expect((await answer(deps, pass({ messageId: 14 }), 'no', NOW)).say).toContain('already approved');
    expect((await saved())[0]?.status).toBe('by_hand');
    expect((await claimMessages(db, NOW)).at(-1)?.content).toContain('changed their mind');
  });
});

describe('checking again before approval', () => {
  const check = async (action: Action) => readStripe(deps, teamId, reader => recheck(reader, action));

  it('passes when nothing changed, and stops for every change that matters', async () => {
    const action = await proposed();
    expect(await check(action)).toEqual({ kind: 'ok' });
    stripe.refund('pi_1');
    expect(await check(action)).toMatchObject({ kind: 'already_done', reason: expect.stringContaining('other payment') });
    stripe.state.refunds.length = 0;
    stripe.refund('pi_2');
    expect((await check(action)).kind).toBe('already_done');
    stripe.state.refunds.length = 0;
    stripe.refund('pi_1', { amount: 100 });
    expect((await check(action)).kind).toBe('blocked');
    stripe.state.refunds.length = 0;
    stripe.state.payments = [PAIR[0]!, { ...PAIR[1]!, disputed: true }];
    expect((await check(action)).kind).toBe('blocked');
    stripe.state.payments = [PAIR[0]!, { ...PAIR[1]!, amount: 9900 }];
    expect((await check(action)).kind).toBe('blocked');
  });
});

describe('a turn', () => {
  const message = (id: number, content: string, type = 0, isPrivate = false) => ({ id, content, message_type: type, private: isPrivate, created_at: id });
  const turn = (messages: TurnContext['messages'], change: Partial<TurnContext> = {}): TurnContext => ({
    teamId,
    conversationId: 55,
    runId: 1,
    customer: { email: 'maya@example.com', verified: true },
    messages,
    lastMessageId: messages.at(-1)?.id ?? 0,
    appTeams: [{ id: 4, name: 'Billing' }],
    ...change,
  });

  it('gives the brain a pass only for a verified customer of a team with refunds on', async () => {
    expect(await actionsForTurn(deps, turn([message(10, 'hi')], { customer: { email: 'maya@example.com', verified: false } }))).toBeUndefined();
    const actions = await actionsForTurn(deps, turn([message(10, 'hi')]));
    expect(actions).toMatchObject({ url: 'https://agent.example.com/actions', can_answer: false, open: [] });
    expect(openPass(ENCRYPTION_KEY, PASS_LABEL, actions!.token)).toEqual(pass());
    await db.query('update agent.teams set refunds_enabled = false');
    expect(await actionsForTurn(deps, turn([message(10, 'hi')]))).toBeUndefined();
  });

  it('counts a question only from a public message with the amount, sent after the proposal', async () => {
    await proposed();
    const notAsked = [message(9, 'You paid $34.00', 1), message(11, 'Refund $34.00?', 1, true), message(12, 'One moment', 1), message(13, 'I paid $34.00')];
    expect((await actionsForTurn(deps, turn(notAsked)))?.can_answer).toBe(false);
    expect((await actionsForTurn(deps, turn([message(11, 'Shall we refund the second $34.00?', 1), message(12, 'yes')])))?.can_answer).toBe(true);
    expect((await saved())[0]).toMatchObject({ askedMessageId: 11, timesAsked: 1 });
  });

  it('adds the amount when the reply left it out, and hands over after asking twice', async () => {
    const action = await proposed();
    expect((await finishReply(deps, turn([]), 'Shall I refund it?')).reply).toBe('Shall I refund it?\n\nReply YES to go ahead with the $34.00 refund.');
    expect((await finishReply(deps, turn([]), 'Shall I refund the $34.00?')).reply).toBe('Shall I refund the $34.00?');
    await markAsked(db, action.id, 11, 2);
    expect((await finishReply(deps, turn([]), 'Hm')).handoff).toMatchObject({ team: 'Billing', reason: expect.stringContaining('asked 2 times') });
  });

  it("runs the tools only with this service's own action pass", async () => {
    const app = createHttpApp({ db, encryptionKey: ENCRYPTION_KEY, enqueueTurn: async () => true, healthCheck: async () => undefined, apps: { publicUrl: '', env: {}, fetch: stripe.fetch, publicAppUrl: 'https://app.example.com' } });
    const call = (path: string, token: string, body: unknown) =>
      app.request(`/actions/${path}`, { method: 'POST', headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' }, body: JSON.stringify(body) });
    const token = signPass(ENCRYPTION_KEY, PASS_LABEL, pass());
    expect((await call('propose', signPass(ENCRYPTION_KEY, 'lookup-pass', pass()), { charge_id: 'pi_2' })).status).toBe(401);
    expect((await call('propose', `${token}x`, { charge_id: 'pi_2' })).status).toBe(401);
    expect((await call('answer', token, { answer: 'maybe' })).status).toBe(422);
    expect(await (await call('propose', token, { charge_id: 'pi_2' })).json()).toMatchObject({ action: { status: 'awaiting_customer', amount: '$34.00' } });
  });
});
