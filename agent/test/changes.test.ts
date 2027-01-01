import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { cardsFor, decide, type Actor, type Decision } from '../src/actions/decide.js';
import { actionsIn, move, type Action } from '../src/actions/store.js';
import type { AppsDeps } from '../src/apps.js';
import type { AppClient } from '../src/chatwoot.js';
import type { Db } from '../src/db.js';
import { sweepActions } from '../src/jobs/action-sweep.js';
import { ConnectorBody, createConnector, removeConnector, updateConnector } from '../src/lookups/custom.js';
import { lookupsForTurn, readPass, runLookup } from '../src/lookups/index.js';
import { setFlag } from '../src/trust.js';
import { createTestTeam, ENCRYPTION_KEY, freshDb, QUIET_APP } from './helpers.js';

const DANA = 'dana@example.com';
const ADMIN: Actor = { id: 1, name: 'Ana', admin: true, teamIds: [] };
const OPS = { id: 2, name: 'Omar', admin: false, teamIds: [7] };
const LEE = { id: 3, name: 'Lee', admin: false, teamIds: [9] };
const TOOL = 'lookup__skip_a_delivery_1';
const DAY = 24 * 60 * 60_000;

const skip = {
  name: 'Skip a delivery',
  purpose: 'When a customer wants to skip their next box.',
  method: 'POST',
  url: 'https://api.acme.com/boxes/{{box_number}}/skip',
  auth: { kind: 'bearer', value: 'acme-key' },
  inputs: [
    { name: 'box_number', kind: 'number', ask: 'the box number' },
    { name: 'reason', kind: 'text', ask: 'why they want to skip it' },
  ],
  body: '{"box": "{{box_number}}", "note": "Asked by {{verified_email}}: {{reason}}"}',
  done_message: 'Box {{box_number}} is skipped.',
  approver_team_id: 7,
};
const details = { box_number: '42', reason: 'On holiday", "box": "1' };

let db: Db;
let teamId: number;
let calls: Array<{ url: string; init: RequestInit }>;
let answer: () => Response;
let sent: string[];

const deps = (): AppsDeps => ({
  db,
  encryptionKey: ENCRYPTION_KEY,
  publicUrl: 'https://agent.example.com',
  env: {},
  lookupHost: async () => ['203.0.114.7'],
  fetch: (async (url: string, init: RequestInit) => {
    calls.push({ url: String(url), init });
    return answer();
  }) as typeof fetch,
});
const save = (change: object = {}) => createConnector(deps(), teamId, ConnectorBody.parse({ ...skip, ...change }));
const actions = (): Promise<Action[]> => actionsIn(db, teamId, 55);
const lookups = (messageId = 10) => lookupsForTurn(deps(), teamId, { email: DANA, verified: true }, { turn: { conversationId: 55, runId: 1, messageId } });
const ask = async (given: Record<string, unknown> = details, tool = TOOL) => runLookup(deps(), readPass(deps(), (await lookups())!.token)!, tool, given);

async function click(decision: Decision, actor = ADMIN, change: object = {}) {
  const [action] = await actions();
  return decide(deps(), teamId, { actionId: action!.id, conversationId: 55, decision, actor, fingerprint: action!.fingerprint, ...change });
}
async function sweep(now = new Date()) {
  const record = (name: string) => async (_account: number, _conversation: number, value?: unknown) => void sent.push(`${name}: ${value ?? ''}`);
  const app = { ...QUIET_APP, createPrivateNote: record('note'), sendReply: record('customer'), assignTeam: record('team'), setPriority: record('priority'), openConversation: record('open'), listMessages: async () => [] } as unknown as AppClient;
  sent = [];
  await sweepActions({ db, encryptionKey: ENCRYPTION_KEY, appClientFor: () => app, apps: { ...deps() } }, now);
  return sent;
}

beforeEach(async () => {
  db ??= await freshDb();
  await db.query('truncate agent.teams restart identity cascade');
  await db.query('update agent.flags set value = false');
  ({ teamId } = await createTestTeam(db, { accountId: 4 }));
  await db.query("insert into agent.runs (team_id, conversation_id, job_id, attempt) values ($1, 55, 'job', 1)", [teamId]);
  calls = [];
  sent = [];
  answer = () => new Response('{}', { status: 200 });
});
afterAll(async () => db?.end());

describe('asking for a change', () => {
  it('is saved for a person, once, and nothing is sent', async () => {
    await save();
    const first = await ask();
    expect(first).toEqual({ say: 'The request "Skip a delivery" is with a teammate, who reviews it within one business day. Don\'t say it\'s done or approved.' });
    expect(await ask()).toEqual(first);
    expect(calls).toEqual([]);
    expect(await actions()).toMatchObject([{ kind: 'connector_change', status: 'awaiting_approval', customerEmail: DANA, customerMessage: 'Box 42 is skipped.' }]);
    expect((await lookups())!.open).toEqual([(first as { say: string }).say]);

    expect(await sweep()).toEqual([
      'team: 7',
      'open: ',
      `note: Change #1 (Skip a delivery) needs approval.\n\nCustomer: ${DANA}\nBox number: 42\nReason: On holiday", "box": "1\nNext: approve or reject it on the card above the reply box.`,
    ]);
  });

  it('is only described in a try-out, and never offered to staff or on calls', async () => {
    await save();
    const tryOut = (await lookupsForTurn(deps(), teamId, { email: DANA, verified: true }))!;
    expect(await runLookup(deps(), readPass(deps(), tryOut.token)!, TOOL, details)).toEqual({ say: expect.stringContaining('try-out') });
    expect(await runLookup(deps(), { teamId, email: DANA, use: 'call' }, TOOL, details)).toMatchObject({ error: 'not_allowed' });
    expect(await lookupsForTurn(deps(), teamId, { email: DANA, verified: true }, { use: 'staff' })).toBeUndefined();
    expect(await actions()).toEqual([]);
  });

  it('goes to a person while changes are paused, or when a chat asks for a fourth one', async () => {
    await save();
    for (const box of ['1', '2', '3']) await ask({ ...details, box_number: box });
    expect(await ask({ ...details, box_number: '4' })).toMatchObject({ handoff: { team: null } });
    await setFlag(db, 'actions_paused', true);
    expect(await ask({ ...details, box_number: '1' })).toMatchObject({ handoff: { team: null } });
    expect(await actions()).toHaveLength(3);
  });

  it('warns the approver when the request does not say who the customer is', async () => {
    await save({ body: null, inputs: [skip.inputs[0]] });
    await ask({ box_number: '42' });
    expect((await cardsFor(deps(), teamId, 55, ADMIN))[0]!.warnings).toEqual([`Magpie can't tell whether this belongs to ${DANA}. Check before you approve.`]);
  });

  it('needs a message for the customer, and a body that is JSON', () => {
    const problem = (change: object) => ConnectorBody.safeParse({ ...skip, ...change }).error?.issues[0]?.message;
    expect(problem({ done_message: '' })).toBe("Write what the customer hears once it's done.");
    expect(problem({ body: '{"box": {{box_number}}, "why": "{{reason}}"}' })).toBe('The body must be JSON, with placeholders inside quotes.');
    expect(problem({})).toBeUndefined();
  });
});

describe('deciding on a change', () => {
  beforeEach(async () => {
    await save();
    await ask();
  });

  it('shows what goes into it, and who can decide', async () => {
    for (const [actor, mayDecide] of [[ADMIN, true], [OPS, true], [LEE, false]] as const) {
      expect(await cardsFor(deps(), teamId, 55, actor)).toMatchObject([{ kind: 'connector_change', name: 'Skip a delivery', can_decide: mayDecide, warnings: [] }]);
    }
    expect((await cardsFor(deps(), teamId, 55, ADMIN))[0]).toMatchObject({ values: [{ label: 'Customer', value: DANA }, { label: 'Box number', value: '42' }, { label: 'Reason', value: details.reason }] });
    await expect(click('approve', LEE)).rejects.toMatchObject({ status: 403 });
  });

  it('sends it once when approved, and tells the customer', async () => {
    const results = await Promise.allSettled([click('approve', OPS, { customerMessage: 'All set, box 42 is skipped.' }), click('approve')]);
    expect(results.map(result => result.status).sort()).toEqual(['fulfilled', 'rejected']);
    expect(calls).toHaveLength(1);
    const { url, init } = calls[0]!;
    expect(url).toBe('https://api.acme.com/boxes/42/skip');
    expect(init).toMatchObject({ method: 'POST', redirect: 'manual', headers: { authorization: 'Bearer acme-key', 'idempotency-key': 'magpie-1', 'content-type': 'application/json' } });
    // What the customer typed stays inside its own value.
    expect(JSON.parse(String(init.body))).toEqual({ box: 42, note: `Asked by ${DANA}: ${details.reason}` });
    expect((await actions())[0]).toMatchObject({ status: 'succeeded' });
    expect((await sweep()).filter(line => line.startsWith('customer'))).toHaveLength(1);
  });

  it('can be made again a day later, not right away', async () => {
    await click('approve');
    expect(await ask()).toEqual({ say: expect.stringContaining('was done on') });
    await db.query('update agent.actions set status_since = $1', [new Date(Date.now() - DAY)]);
    expect(await ask()).toEqual({ say: expect.stringContaining('is with a teammate') });
    expect(await actions()).toHaveLength(2);
  });

  it('sends nothing when it is rejected', async () => {
    expect(await click('reject')).toMatchObject({ status: 'rejected' });
    expect(calls).toEqual([]);
  });

  it('says whether a failed one may have gone through, and can be tried again', async () => {
    answer = () => new Response('{}', { status: 409 });
    expect(await click('approve')).toMatchObject({ status: 'failed', reason: 'The API answered with an error (409). Nothing changed.' });
    answer = () => new Response('{}', { status: 502 });
    expect(await click('try_again')).toMatchObject({ status: 'failed', reason: expect.stringContaining('It may have gone through') });
    answer = () => {
      throw new Error('socket hang up');
    };
    expect(await click('try_again')).toMatchObject({ status: 'failed', reason: expect.stringContaining('It may have gone through') });
    answer = () => new Response(null, { status: 204 });
    expect(await click('try_again')).toMatchObject({ status: 'succeeded' });
    expect(new Set(calls.map(call => (call.init.headers as Record<string, string>)['idempotency-key']))).toEqual(new Set(['magpie-1']));
  });

  it('goes to a person when the customer asks again after a failed one, so it is never sent twice', async () => {
    answer = () => new Response('{}', { status: 502 });
    await click('approve');
    expect(await ask()).toMatchObject({ handoff: { reason: expect.stringContaining('the last try failed') } });
    expect(await actions()).toHaveLength(1);
  });

  it('stops when the connector changed or went away since', async () => {
    await updateConnector(deps(), teamId, 1, ConnectorBody.parse({ ...skip, url: 'https://api.acme.com/boxes/{{box_number}}/cancel' }));
    expect(await click('approve')).toMatchObject({ status: 'blocked' });
    await ask();
    await removeConnector(deps(), teamId, 1);
    expect(await click('approve')).toMatchObject({ status: 'blocked' });
    expect(calls).toEqual([]);
  });

  it('is refused while changes are paused', async () => {
    await setFlag(db, 'actions_paused', true);
    await expect(click('approve')).rejects.toMatchObject({ status: 409, message: 'Changes are paused right now.' });
    expect(await click('reject')).toMatchObject({ status: 'rejected' });
  });
});

it('reminds the team, expires after 3 days, and fails one that was cut off while sending', async () => {
  await save();
  await ask();
  await sweep();
  expect((await sweep(new Date(Date.now() + DAY))).join()).toContain('Change #1 (Skip a delivery) has waited a day');
  await sweep(new Date(Date.now() + 3 * DAY + 60_000));
  expect((await actions())[0]!.status).toBe('expired');

  await ask();
  const [action] = await actions();
  await move(db, action!.id, { from: 'awaiting_approval', to: 'settling', actor: 'Ana', now: new Date(), nextCheckAt: new Date() });
  await sweep(new Date(Date.now() + 60_000));
  expect((await actions())[0]).toMatchObject({ status: 'failed', reason: expect.stringContaining('It may have gone through') });
});
