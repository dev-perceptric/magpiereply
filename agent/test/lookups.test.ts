import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { connectionsForTurn, type AppsDeps } from '../src/apps.js';
import { decrypt } from '../src/crypto.js';
import type { Db } from '../src/db.js';
import { createHttpApp } from '../src/http.js';
import { fieldsOf, onlyForEmail, pick } from '../src/lookups/fields.js';
import { lookupsForTurn, lookupTools, type TurnLookups } from '../src/lookups/index.js';
import { createTestTeam, ENCRYPTION_KEY, freshDb, INTERNAL_KEY } from './helpers.js';

const ACCOUNT_ID = 4;
const DANA = 'dana@example.com';
const COMPOSIO = { COMPOSIO_API_KEY: 'composio-key', COMPOSIO_HUBSPOT_AUTH_CONFIG_ID: 'ac_1' };

let db: Db;
let teamId: number;

interface Call {
  url: string;
  method: string;
  headers: Record<string, string>;
  body: Record<string, never> | null;
}
let calls: Call[];
let answer: (call: Call) => Response;

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

const fakeFetch = (async (url: string, init: RequestInit = {}) => {
  const call = {
    url: String(url),
    method: init.method ?? 'GET',
    headers: Object.fromEntries(new Headers(init.headers).entries()),
    body: init.body ? JSON.parse(String(init.body)) : null,
  };
  calls.push(call);
  return answer(call);
}) as typeof fetch;

const apps = (env: Record<string, string> = COMPOSIO) => ({
  publicUrl: 'https://agent.example.com',
  env,
  fetch: fakeFetch,
  lookupHost: async (host: string) => (host === 'intranet.example.com' ? ['10.0.0.5'] : ['203.0.114.7']),
});
const deps = (env?: Record<string, string>): AppsDeps => ({ db, encryptionKey: ENCRYPTION_KEY, ...apps(env) });

function app(env?: Record<string, string>) {
  return createHttpApp({
    db,
    encryptionKey: ENCRYPTION_KEY,
    enqueueTurn: async () => true,
    healthCheck: async () => undefined,
    apps: { ...apps(env), publicAppUrl: 'https://app.example.com' },
    internal: {
      internalApiKey: INTERNAL_KEY,
      publicUrl: 'https://agent.example.com',
      enqueueRead: async () => undefined,
      enqueueSync: async () => undefined,
      enqueueReplay: async () => undefined,
      enqueueQuestions: async () => undefined,
      apps: apps(env),
    },
  });
}

async function call(method: string, path: string, body?: unknown, key = INTERNAL_KEY) {
  const response = await app().request(`/internal/accounts/${ACCOUNT_ID}${path}`, {
    method,
    headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: response.status, body: (await response.json().catch(() => null)) as any };
}

async function runTool(lookups: TurnLookups, tool: string, token = lookups.token, details?: object) {
  const response = await app().request('/lookups/run', {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify({ tool, details }),
  });
  return { status: response.status, body: (await response.json()) as any };
}

const loyalty = {
  name: 'Loyalty points',
  purpose: 'Questions about points and tier.',
  url: 'https://api.acme.com/customers?email={{verified_email}}',
  auth: { kind: 'bearer', value: 'acme-key' },
  fields: ['points', 'tier.name'],
};
const verified = { email: DANA, verified: true };

beforeEach(async () => {
  db ??= await freshDb();
  await db.query('truncate agent.teams restart identity cascade');
  ({ teamId } = await createTestTeam(db, { accountId: ACCOUNT_ID }));
  calls = [];
  answer = () => json({ email: DANA, points: 320, tier: { name: 'Gold', internal_score: 9 }, password: 'x' });
});

afterAll(async () => {
  await db?.end();
});

describe('fields', () => {
  const orders = { count: 2, orders: [{ no: 1, customer: { email: 'Dana@Example.com' } }, { no: 2, customer: { email: 'sam@example.com' }, note: 'late' }] };

  it('lists every value once with a sample, and marks sensitive names and the email', () => {
    expect(fieldsOf(orders, DANA).map(field => [field.path, field.sample, field.matchesEmail])).toEqual([
      ['count', '2', false],
      ['orders[].no', '1', false],
      ['orders[].customer.email', 'Dana@Example.com', true],
      ['orders[].note', 'late', false],
    ]);
    expect(fieldsOf({ api_key: 'k', 'a.b': 1 }, DANA)).toEqual([{ path: 'api_key', sample: 'k', sensitive: true, matchesEmail: false }]);
  });

  it('keeps only the picked fields, in the same shape', () => {
    expect(pick(orders, ['orders[].no'])).toEqual({ orders: [{ no: 1 }, { no: 2 }] });
    expect(pick([{ a: null, b: 1 }], ['[].a'])).toEqual([{ a: null }]);
    expect(pick(orders, ['gone'])).toBeUndefined();
  });

  it("drops other customers' rows, and an answer that isn't this customer's", () => {
    expect(onlyForEmail(orders, 'orders[].customer.email', DANA)).toEqual({ count: 2, orders: [orders.orders[0]] });
    expect(onlyForEmail({ email: 'sam@example.com', points: 1 }, 'email', DANA)).toBeUndefined();
    expect(onlyForEmail([{ email: DANA }, { email: 'x@example.com' }], '[].email', DANA)).toEqual([{ email: DANA }]);
  });
});

describe('custom connectors', () => {
  it('tests an address before saving, with the key and the escaped email', async () => {
    const { status, body } = await call('POST', '/connectors/test', { url: loyalty.url, auth: { kind: 'header', header: 'X-Api-Key', value: 'acme-key' }, email: 'dana+vip@example.com' });

    expect(status).toBe(200);
    expect(calls[0]).toMatchObject({ url: 'https://api.acme.com/customers?email=dana%2Bvip%40example.com', headers: { 'x-api-key': 'acme-key' } });
    expect(body.fields).toContainEqual({ path: 'tier.name', sample: 'Gold', sensitive: false, matches_email: false });
    expect(body.fields).toContainEqual({ path: 'password', sample: '••••', sensitive: true, matches_email: false });
  });

  it('refuses private addresses, redirects and addresses without the email', async () => {
    const test = (url: string) => call('POST', '/connectors/test', { url, auth: { kind: 'none' }, email: DANA });

    expect((await test('https://intranet.example.com/?e={{verified_email}}')).body.error).toContain('public https site');
    expect((await test('http://api.acme.com/?e={{verified_email}}')).body.error).toContain('start with https');
    expect((await test('https://api.acme.com/customers')).body.error).toContain('{{verified_email}}');
    expect((await test('https://{{verified_email}}/customers')).body.error).toContain('belong in the path');
    expect(calls).toEqual([]);

    answer = () => new Response(null, { status: 302, headers: { location: 'https://evil.example.com/' } });
    expect(await test('https://api.acme.com/?e={{verified_email}}')).toMatchObject({ status: 422, body: { error: 'The API answered with an error (302).' } });
    expect(calls).toHaveLength(1);
  });

  it('saves the key encrypted and never sends it back', async () => {
    const { status, body } = await call('POST', '/connectors', loyalty);

    expect(status).toBe(201);
    expect(body.connector).toMatchObject({ name: 'Loyalty points', auth: { kind: 'bearer', header: null, saved: true }, enabled: true, last_error: null });
    expect(JSON.stringify(body)).not.toContain('acme-key');
    const row = (await db.query('select auth_value_enc from agent.custom_connectors')).rows[0];
    expect(decrypt(row.auth_value_enc, ENCRYPTION_KEY)).toBe('acme-key');
  });

  it('keeps the saved key for the same site, and asks for it again for another one', async () => {
    const { connector } = (await call('POST', '/connectors', loyalty)).body;
    const edit = { ...loyalty, auth: { kind: 'bearer' } };

    expect((await call('PUT', `/connectors/${connector.id}`, { ...edit, url: 'https://api.acme.com/v2?email={{verified_email}}' })).status).toBe(200);
    const moved = await call('PUT', `/connectors/${connector.id}`, { ...edit, url: 'https://evil.example.com/?email={{verified_email}}' });
    expect(moved).toMatchObject({ status: 422, body: { error: 'The address is on a different site now. Enter the key again.' } });
    const test = await call('POST', '/connectors/test', { id: connector.id, url: 'https://evil.example.com/?email={{verified_email}}', auth: { kind: 'bearer' }, email: DANA });
    expect(test.status).toBe(422);
    expect(calls).toEqual([]);
  });

  it("can't be read, changed or removed from another account", async () => {
    const { connector } = (await call('POST', '/connectors', loyalty)).body;
    await createTestTeam(db, { accountId: 5 });
    const other = (method: string, body?: unknown) =>
      app().request(`/internal/accounts/5/connectors/${connector.id}`, {
        method,
        headers: { authorization: `Bearer ${INTERNAL_KEY}`, 'content-type': 'application/json' },
        body: body ? JSON.stringify(body) : undefined,
      });

    expect((await other('PUT', loyalty)).status).toBe(404);
    expect((await other('PATCH', { enabled: false })).status).toBe(404);
    expect((await other('DELETE')).status).toBe(404);
    expect((await call('GET', '/connectors')).body.connectors).toHaveLength(1);
    expect((await call('GET', '/connectors', undefined, 'wrong')).status).toBe(401);
    expect((await call('DELETE', `/connectors/${connector.id}`)).status).toBe(200);
  });

  it('stops at thirty', async () => {
    for (let index = 0; index < 30; index += 1) await call('POST', '/connectors', loyalty);
    expect(await call('POST', '/connectors', loyalty)).toMatchObject({ status: 422, body: { error: 'You can have 30 custom connectors.' } });
  });

  it('points out connectors that sound alike, while both are on', async () => {
    await call('POST', '/connectors', loyalty);
    await call('POST', '/connectors', { ...loyalty, name: 'Loyalty tier', purpose: 'Points and tier' });
    await call('POST', '/connectors', { ...loyalty, name: 'Warranty', purpose: 'When a product stops being covered' });
    const twins = async () => (await call('GET', '/connectors')).body.connectors.map((row: { sounds_like: string | null }) => row.sounds_like);

    expect(await twins()).toEqual(['Loyalty tier', 'Loyalty points', null]);
    expect((await call('PATCH', '/connectors/2', { enabled: false })).body.connector.sounds_like).toBeNull();
    expect(await twins()).toEqual([null, null, null]);
  });
});

describe('lookups in a turn', () => {
  it('offers nothing to a customer who is not verified', async () => {
    await call('POST', '/connectors', loyalty);
    expect(await lookupsForTurn(deps(), teamId, { email: DANA, verified: false })).toBeUndefined();
    expect(await lookupsForTurn(deps(), teamId, { email: null, verified: true })).toBeUndefined();
  });

  it('answers with the picked fields only, for the email in the pass', async () => {
    await call('POST', '/connectors', loyalty);
    const lookups = (await lookupsForTurn(deps(), teamId, verified))!;

    expect(lookups.url).toBe('https://agent.example.com/lookups/run');
    expect(lookups.tools.map(tool => tool.name)).toEqual(['lookup__loyalty_points_1']);
    expect(lookups.token).not.toContain('acme-key');
    expect((await runTool(lookups, 'lookup__loyalty_points_1')).body).toEqual({ result: '{"points":320,"tier":{"name":"Gold"}}' });
    expect(calls[0]!.url).toBe('https://api.acme.com/customers?email=dana%40example.com');
    expect(calls[0]!.headers.authorization).toBe('Bearer acme-key');
  });

  it('refuses a changed or old pass, and a tool the team does not have', async () => {
    await call('POST', '/connectors', loyalty);
    const lookups = (await lookupsForTurn(deps(), teamId, verified))!;
    const [payload, signature] = lookups.token.split('.');
    const forged = Buffer.from(JSON.stringify({ teamId, email: 'sam@example.com', until: Date.now() + 60_000 })).toString('base64url');

    expect((await runTool(lookups, 'lookup__loyalty_points_1', `${forged}.${signature}`)).status).toBe(401);
    expect((await runTool(lookups, 'lookup__loyalty_points_1', payload)).status).toBe(401);
    expect((await runTool(lookups, 'lookup__other_9')).body.error).toBe('not_allowed');
    await call('PATCH', '/connectors/1', { enabled: false });
    expect((await runTool(lookups, 'lookup__loyalty_points_1')).body.error).toBe('not_allowed');
    expect(calls).toEqual([]);
  });

  it("says there is no record for a 404 and for someone else's answer", async () => {
    await call('POST', '/connectors', { ...loyalty, email_field: 'email' });
    const lookups = (await lookupsForTurn(deps(), teamId, verified))!;

    answer = () => json({ email: 'sam@example.com', points: 999 });
    expect((await runTool(lookups, 'lookup__loyalty_points_1')).body.error).toBe('no_record');
    answer = () => json({ error: 'none' }, 404);
    expect((await runTool(lookups, 'lookup__loyalty_points_1')).body.error).toBe('no_record');
  });

  it('keeps the last problem for the team, not the customer, until a lookup works', async () => {
    await call('POST', '/connectors', loyalty);
    const lookups = (await lookupsForTurn(deps(), teamId, verified))!;
    const lastError = async () => (await call('GET', '/connectors')).body.connectors[0].last_error;

    answer = () => json({}, 401);
    expect((await runTool(lookups, 'lookup__loyalty_points_1')).body).toEqual({ error: 'lookup_failed', say: "Say you can't see that right now and offer a person." });
    expect(await lastError()).toBe('The API refused the key (401).');
    answer = () => json({ points: 1 });
    await runTool(lookups, 'lookup__loyalty_points_1');
    expect(await lastError()).toBeNull();
  });
});

describe('lookups that take details', () => {
  const order = {
    ...loyalty,
    name: 'Order status',
    purpose: 'Where an order is.',
    url: 'https://api.acme.com/orders/{{order_number}}',
    inputs: [{ name: 'order_number', kind: 'text', ask: 'the order number, like A-1001' }],
    fields: ['status'],
    email_field: 'buyer.email',
  };
  const TOOL = 'lookup__order_status_1';
  const lookUp = async (details?: object) => {
    const lookups = (await lookupsForTurn(deps(), teamId, verified))!;
    return (await runTool(lookups, TOOL, lookups.token, details)).body;
  };

  it('needs the email check, and a description of each placeholder', async () => {
    const save = async (change: object) => (await call('POST', '/connectors', { ...order, ...change })).body.error;

    expect(await save({ email_field: null })).toContain("Pick the field with the customer's email.");
    expect(await save({ inputs: [] })).toBe('Describe {{order_number}}, so Magpie knows what to ask for.');
    expect(await save({ url: 'https://api.acme.com/orders?email={{verified_email}}' })).toBe("{{order_number}} isn't in the address or the body.");
    expect(await save({ url: 'https://api.acme.com/orders/{{Order number}}' })).toContain('Use small letters');
    expect(await save({ url: 'https://{{order_number}}.acme.com/orders' })).toContain('belong in the path');
    // Nobody can guess their way to a record with a date, so the email in the address is enough.
    const byDay = { url: 'https://api.acme.com/visits?email={{verified_email}}&day={{day}}', inputs: [{ name: 'day', kind: 'date', ask: 'the day' }], email_field: null };
    expect((await call('POST', '/connectors', { ...order, ...byDay })).status).toBe(201);
  });

  it('reads an order by its number, only when it carries the verified email', async () => {
    await call('POST', '/connectors', order);
    const [tool] = (await lookupsForTurn(deps(), teamId, verified))!.tools;
    expect(tool!.input_schema).toEqual({ type: 'object', properties: { order_number: { type: 'string', description: 'the order number, like A-1001' } }, required: ['order_number'] });

    answer = () => json({ status: 'Shipped', buyer: { email: DANA } });
    expect(await lookUp({ order_number: ' A/1 001 ' })).toEqual({ result: '{"status":"Shipped"}' });
    expect(calls[0]!.url).toBe('https://api.acme.com/orders/A%2F1%20001');

    const notFound = { error: 'no_record', say: "Say you can't find that under their signed-in email, and ask them to check it." };
    answer = () => json({ status: 'Shipped', buyer: { email: 'sam@example.com' } });
    expect(await lookUp({ order_number: 'A-1002' })).toEqual(notFound);
    answer = () => json({ status: 'Shipped' });
    expect(await lookUp({ order_number: 'A-1003' })).toEqual(notFound);
    answer = () => json({}, 404);
    expect(await lookUp({ order_number: 'A-1004' })).toEqual(notFound);
  });

  it('asks for a detail that is missing or could change the address', async () => {
    await call('POST', '/connectors', order);
    for (const bad of [undefined, {}, { order_number: ' ' }, { order_number: '..' }, { order_number: 'a\nb' }, { order_number: 'x'.repeat(201) }]) {
      expect(await lookUp(bad)).toEqual({ error: 'missing_detail', say: 'Ask the customer for this first: the order number, like A-1001.' });
    }
    expect(calls).toEqual([]);
  });

  it('is tested with an example, and stays off phone calls', async () => {
    answer = () => json({ status: 'Shipped', buyer: { email: DANA } });
    const test = { url: order.url, auth: order.auth, inputs: order.inputs, email: DANA };
    expect((await call('POST', '/connectors/test', test)).body.error).toBe('Fill in an example for each detail.');
    const { body } = await call('POST', '/connectors/test', { ...test, values: { order_number: '7' } });
    expect(body.fields).toContainEqual({ path: 'buyer.email', sample: DANA, sensitive: false, matches_email: true });

    await call('POST', '/connectors', order);
    expect(await lookupTools(deps(), teamId, 'call')).toEqual([]);
    expect(await lookupTools(deps(), teamId, 'staff')).toHaveLength(1);
  });
});

describe('Cal.com with a key', () => {
  const booking = (email: string) => ({ id: 1, title: 'Fitting', status: 'accepted', start: '2033-09-05T09:00:00Z', end: '2033-09-05T09:30:00Z', location: 'Studio', attendees: [{ name: 'D', email }] });
  const types = [
    { id: 7, title: 'Fitting', slug: 'fitting', lengthInMinutes: 30, bookingUrl: 'https://cal.com/acme/fitting', hidden: false },
    { id: 8, title: 'Repair visit', slug: 'repair', lengthInMinutes: 60, bookingUrl: 'https://cal.com/acme/repair', hidden: false },
    { id: 9, title: 'Staff only', slug: 'staff', hidden: true },
  ];
  let bookings: object[];
  const connect = () => call('POST', '/apps/calcom/connect', { api_key: ' cal_live_1 ' });
  const lookUp = async (tool: string, details?: object) => {
    const lookups = (await lookupsForTurn(deps(), teamId, verified))!;
    return (await runTool(lookups, tool, lookups.token, details)).body;
  };

  beforeEach(() => {
    bookings = [booking('DANA@example.com'), booking('sam@example.com')];
    answer = () => {
      const { url } = calls.at(-1)!;
      if (url.includes('/event-types')) return json({ status: 'success', data: types });
      if (url.includes('/slots')) return json({ status: 'success', data: { '2033-09-05': [{ start: '2033-09-05T09:00:00.000Z' }, { start: '2033-09-05T10:30:00.000Z' }] } });
      return json({ status: 'success', data: bookings });
    };
  });

  it('tries the key before it saves it', async () => {
    answer = () => json({}, 401);
    expect(await connect()).toMatchObject({ status: 422, body: { error: 'Cal.com refused that key. Check it and try again.' } });
    expect((await call('POST', '/apps/calcom/connect', { api_key: 'two words' })).status).toBe(422);
    expect(await lookupsForTurn(deps(), teamId, verified)).toBeUndefined();
  });

  it("reads only the customer's own bookings, and never gives the key to the brain", async () => {
    expect((await connect()).body).toEqual({ status: 'connected' });
    expect(calls[0]).toMatchObject({ url: 'https://api.cal.com/v2/event-types', headers: { authorization: 'Bearer cal_live_1', 'cal-api-version': '2026-06-12' } });
    expect(await connectionsForTurn(deps(), teamId)).toEqual([]);

    const { result } = await lookUp('lookup__calcom_bookings');
    expect(JSON.parse(result)).toEqual({ bookings: [{ title: 'Fitting', status: 'accepted', start: '2033-09-05T09:00:00Z', end: '2033-09-05T09:30:00Z', location: 'Studio' }] });
    expect(new URL(calls.at(-1)!.url).searchParams.get('attendeeEmail')).toBe(DANA);
    bookings = [booking('sam@example.com')];
    expect(await lookUp('lookup__calcom_bookings')).toMatchObject({ error: 'no_record' });
  });

  it('finds open times for a meeting the team offers, and asks which one when it is unclear', async () => {
    await connect();
    const { result } = await lookUp('lookup__calcom_times', { meeting: 'fitting', from_day: '2033-09-05' });
    expect(JSON.parse(result)).toEqual({ meeting: 'Fitting', minutes: 30, book_here: 'https://cal.com/acme/fitting', open_times_utc: { '2033-09-05': ['09:00', '10:30'] } });
    expect(Object.fromEntries(new URL(calls.at(-1)!.url).searchParams)).toEqual({ eventTypeId: '7', start: '2033-09-05', end: '2033-09-11', timeZone: 'UTC' });

    expect(await lookUp('lookup__calcom_times', { meeting: 'Staff only', from_day: '2033-09-05' })).toEqual({ error: 'missing_detail', say: 'Ask the customer which meeting they want: Fitting, Repair visit.' });
    expect(await lookUp('lookup__calcom_times', { meeting: 'fitting', from_day: 'Monday' })).toEqual({ error: 'missing_detail', say: 'Ask the customer for this first: the first day that suits them. It must be a date.' });
  });

  it('asks the team to connect again when the key stops working', async () => {
    await connect();
    answer = () => json({}, 401);
    expect(await lookUp('lookup__calcom_bookings')).toMatchObject({ error: 'lookup_failed' });
    const row = (await call('GET', '/apps')).body.apps.find((shown: { provider: string }) => shown.provider === 'calcom');
    expect(row).toMatchObject({ status: 'failed', needs_key: true, error: 'The key stopped working. Connect again with a new one.' });
  });
});

describe('a status page', () => {
  const summary = {
    page: { id: 'p1', name: 'Acme', url: 'https://status.acme.com' },
    status: { indicator: 'major', description: 'Partial System Outage' },
    components: [
      { name: 'Website', status: 'operational', group: false },
      { name: 'Payments', status: 'partial_outage', group: false },
      { name: 'Everything', status: 'partial_outage', group: true },
    ],
    incidents: [
      {
        name: 'Card payments failing',
        status: 'identified',
        impact: 'major',
        shortlink: 'https://stspg.io/1',
        started_at: '2033-09-05T09:00:00Z',
        incident_updates: [
          { status: 'identified', body: 'A fix is on its way.', created_at: '2033-09-05T09:20:00Z' },
          { status: 'investigating', body: 'We are looking into it.', created_at: '2033-09-05T09:00:00Z' },
        ],
      },
    ],
    scheduled_maintenances: [{ name: 'Database upgrade', status: 'scheduled', scheduled_for: '2033-09-08T02:00:00Z', scheduled_until: '2033-09-08T03:00:00Z' }],
  };
  const connect = (address: string) => call('POST', '/apps/statuspage/connect', { api_key: address });
  const visitor = { email: null, verified: false };

  beforeEach(() => {
    answer = () => json(summary);
  });

  it('is read at the address, for a visitor who is not signed in too', async () => {
    expect((await connect('status.acme.com/history')).body).toEqual({ status: 'connected' });
    expect(calls[0]).toMatchObject({ url: 'https://status.acme.com/api/v2/summary.json' });
    expect(calls[0]!.headers).not.toHaveProperty('authorization');

    const lookups = (await lookupsForTurn(deps(), teamId, visitor))!;
    expect(lookups.tools).toMatchObject([{ name: 'lookup__statuspage_summary', for_everyone: true }]);
    const { result } = (await runTool(lookups, 'lookup__statuspage_summary', lookups.token)).body;
    expect(JSON.parse(result)).toEqual({
      overall: 'Partial System Outage',
      affected: [{ name: 'Payments', status: 'partial_outage' }],
      incidents: [
        { name: 'Card payments failing', status: 'identified', impact: 'major', since: '2033-09-05T09:00:00Z', latest_update: 'A fix is on its way.', link: 'https://stspg.io/1' },
      ],
      planned_maintenance: [{ name: 'Database upgrade', status: 'scheduled', from: '2033-09-08T02:00:00Z', until: '2033-09-08T03:00:00Z' }],
    });
  });

  it('stays connected when the page is down for a moment', async () => {
    await connect('status.acme.com');
    const lookups = (await lookupsForTurn(deps(), teamId, visitor))!;
    answer = () => json({}, 503);
    expect((await runTool(lookups, 'lookup__statuspage_summary', lookups.token)).body).toMatchObject({ error: 'lookup_failed' });
    const row = (await call('GET', '/apps')).body.apps.find((shown: { provider: string }) => shown.provider === 'statuspage');
    expect(row).toMatchObject({ status: 'connected', needs_address: true });
  });

  it("gives a visitor nothing about a customer, whatever is asked for", async () => {
    await connect('status.acme.com');
    answer = () => json({ status: 'success', data: [] });
    await call('POST', '/apps/calcom/connect', { api_key: 'cal_live_1' });
    const lookups = (await lookupsForTurn(deps(), teamId, visitor))!;
    expect(lookups.tools.map(tool => tool.name)).toEqual(['lookup__statuspage_summary']);
    expect((await runTool(lookups, 'lookup__calcom_bookings', lookups.token)).body).toMatchObject({ error: 'not_allowed' });
    expect((await lookupsForTurn(deps(), teamId, verified))!.tools).toHaveLength(3);
  });

  it('refuses an address without a status page, and one inside a private network', async () => {
    const refused = { status: 422, body: { error: "There's no status page we can read at that address. Check it and try again." } };
    answer = () => json({ hello: 'there' });
    expect(await connect('acme.com')).toMatchObject(refused);
    answer = () => new Response('<html></html>');
    expect(await connect('acme.com')).toMatchObject(refused);
    calls.length = 0;
    expect(await connect('intranet.example.com')).toMatchObject(refused);
    expect(calls).toEqual([]);
  });
});

describe('HubSpot through Composio', () => {
  const contact = { id: '51', properties: { email: DANA, firstname: 'Dana', lastname: 'Reed', company: 'Reed Studio', hubspot_owner_id: '7' } };
  let composio: { status: string; tools: Record<string, unknown> };

  beforeEach(() => {
    composio = {
      status: 'ACTIVE',
      tools: {
        HUBSPOT_SEARCH_CONTACTS_BY_CRITERIA: { results: [{ id: '50', properties: { email: 'other@example.com' } }, contact] },
        HUBSPOT_RETRIEVE_OWNER_BY_ID_OR_USER_ID: { firstName: 'Sam', lastName: 'Ortiz', email: 'sam@acme.com' },
        HUBSPOT_SEARCH_TICKETS: {
          response_data: {
            results: [
              { id: '1', properties: { subject: 'Old', hs_pipeline: '0', hs_pipeline_stage: '4', createdate: '2026-01-01', closed_date: '2026-01-02' } },
              { id: '2', properties: { subject: 'Invoice copy', hs_pipeline: '0', hs_pipeline_stage: '3', createdate: '2026-12-20' } },
            ],
          },
        },
        HUBSPOT_SEARCH_DEALS: { results: [{ id: '3', properties: { dealname: 'Restock', amount: '900', hs_is_closed: 'false' } }] },
      },
    };
    answer = ({ url, method }) => {
      if (url.endsWith('/connected_accounts/link')) return json({ redirect_url: 'https://connect.composio.dev/link/1', connected_account_id: 'ca_1' }, 201);
      if (url.includes('/connected_accounts/')) return method === 'DELETE' ? json({ success: true }) : json({ status: composio.status, is_disabled: false });
      const data = composio.tools[url.split('/').pop()!];
      return data ? json({ successful: true, data }) : json({ successful: false, error: 'boom', data: {} });
    };
  });

  async function connect() {
    const { body } = await call('POST', '/apps/hubspot/connect');
    const link = calls.find(made => made.url.endsWith('/link'))!;
    return { url: body.authorize_url, link, back: new URL((link.body as unknown as { callback_url: string }).callback_url) };
  }
  const comeBack = (back: URL, extra = '&status=success&connected_account_id=ca_someone_else') => app().request(`${back.pathname}${back.search}${extra}`);

  it('needs both Composio settings', async () => {
    const response = await app({ COMPOSIO_API_KEY: 'k' }).request(`/internal/accounts/${ACCOUNT_ID}/apps/hubspot/connect`, { method: 'POST', headers: { authorization: `Bearer ${INTERNAL_KEY}` } });
    expect(await response.json()).toEqual({ error: "HubSpot isn't set up on this installation yet." });
  });

  it('signs in on Composio, trusts only the account it made, and returns to Connectors', async () => {
    const { url, link, back } = await connect();
    expect(url).toBe('https://connect.composio.dev/link/1');
    expect(link).toMatchObject({ headers: { 'x-api-key': 'composio-key' }, body: { auth_config_id: 'ac_1', user_id: `team_${teamId}` } });

    const response = await comeBack(back);
    const to = new URL(response.headers.get('location')!);
    expect(to.pathname).toBe('/app/accounts/4/ai-agent/connectors');
    expect(Object.fromEntries(to.searchParams)).toEqual({ app: 'hubspot', result: 'connected', message: 'HubSpot is connected.' });
    expect((await db.query('select status, external_id, pending_external_id, state_hash from agent.connections')).rows[0]).toEqual({ status: 'connected', external_id: 'ca_1', pending_external_id: null, state_hash: null });
    expect((await comeBack(back)).status).toBe(400); // the state works once
    const hubspot = (await call('GET', '/apps')).body.apps.find((row: { provider: string }) => row.provider === 'hubspot');
    expect(hubspot.lookups).toEqual([{ key: 'contact', enabled: true }, { key: 'tickets', enabled: true }, { key: 'deals', enabled: false }]);
  });

  it('stays unconnected after a cancelled or unfinished sign-in', async () => {
    const first = await connect();
    expect((await comeBack(first.back, '&status=failed')).headers.get('location')).toContain('result=failed');
    calls = [];
    composio.status = 'INITIATED';
    const second = await connect();
    expect((await comeBack(second.back)).headers.get('location')).toContain("The+sign-in+didn%27t+finish.");
    expect((await db.query('select status from agent.connections')).rows[0].status).toBe('failed');
  });

  it('looks up the contact, tickets and deals of the exact email only', async () => {
    await comeBack((await connect()).back);
    await call('PUT', '/apps/hubspot/lookups', { enabled: ['contact', 'tickets', 'deals'] });
    const lookups = (await lookupsForTurn(deps(), teamId, verified))!;
    expect(lookups.tools.map(tool => tool.name)).toEqual(['lookup__hubspot_contact', 'lookup__hubspot_tickets', 'lookup__hubspot_deals']);

    const record = async (tool: string) => JSON.parse((await runTool(lookups, tool)).body.result);
    expect(await record('lookup__hubspot_contact')).toEqual({ name: 'Dana Reed', company: 'Reed Studio', account_owner: 'Sam Ortiz' });
    expect(await record('lookup__hubspot_tickets')).toEqual({
      tickets: [
        { subject: 'Invoice copy', status: 'Waiting on us', opened: '2026-12-20', closed: null },
        { subject: 'Old', status: 'Closed', opened: '2026-01-01', closed: '2026-01-02' },
      ],
    });
    expect(await record('lookup__hubspot_deals')).toEqual({ deals: [{ name: 'Restock', status: 'Open', amount: '900', close_date: null }] });
    const search = calls.find(made => made.url.endsWith('HUBSPOT_SEARCH_TICKETS'))!;
    expect(search.body).toMatchObject({
      connected_account_id: 'ca_1',
      user_id: `team_${teamId}`,
      arguments: { filterGroups: [{ filters: [{ propertyName: 'associations.contact', operator: 'EQ', value: '51' }] }] },
    });

    composio.tools.HUBSPOT_SEARCH_CONTACTS_BY_CRITERIA = { results: [{ id: '50', properties: { email: 'other@example.com' } }] };
    expect((await runTool(lookups, 'lookup__hubspot_contact')).body.error).toBe('no_record');
  });

  it('marks the app failed when its sign-in is gone, not when HubSpot is down', async () => {
    await comeBack((await connect()).back);
    const lookups = (await lookupsForTurn(deps(), teamId, verified))!;
    const status = async () => (await db.query('select status from agent.connections')).rows[0].status;
    composio.tools = {};

    expect((await runTool(lookups, 'lookup__hubspot_contact')).body.error).toBe('lookup_failed');
    expect(await status()).toBe('connected');
    composio.status = 'EXPIRED';
    expect(await call('POST', '/apps/hubspot/test', { lookup: 'contact', email: DANA })).toMatchObject({ status: 422, body: { error: 'The HubSpot sign-in expired. Connect again.' } });
    expect(await status()).toBe('failed');
    expect(await lookupsForTurn(deps(), teamId, verified)).toBeUndefined();
  });

  it('removes the account from Composio on disconnect, and keeps it when that fails', async () => {
    await comeBack((await connect()).back);
    const working = answer;
    answer = () => json({}, 500);
    expect(await call('DELETE', '/apps/hubspot')).toMatchObject({ status: 502, body: { error: "Couldn't disconnect HubSpot. Try again." } });
    answer = working;
    expect((await call('DELETE', '/apps/hubspot')).status).toBe(200);
    expect(calls.at(-1)).toMatchObject({ method: 'DELETE', url: 'https://backend.composio.dev/api/v3.1/connected_accounts/ca_1' });
    expect((await db.query('select 1 from agent.connections')).rowCount).toBe(0);
  });
});
