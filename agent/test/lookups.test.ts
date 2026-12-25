import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import type { AppsDeps } from '../src/apps.js';
import { decrypt } from '../src/crypto.js';
import type { Db } from '../src/db.js';
import { createHttpApp } from '../src/http.js';
import { fieldsOf, onlyForEmail, pick } from '../src/lookups/fields.js';
import { lookupsForTurn, type TurnLookups } from '../src/lookups/index.js';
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

async function runTool(lookups: TurnLookups, tool: string, token = lookups.token) {
  const response = await app().request('/lookups/run', {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify({ tool }),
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
    expect((await test('https://{{verified_email}}/customers')).body.error).toContain('belongs in the path');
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

  it('stops at ten', async () => {
    for (let index = 0; index < 10; index += 1) await call('POST', '/connectors', loyalty);
    expect(await call('POST', '/connectors', loyalty)).toMatchObject({ status: 422, body: { error: 'You can have 10 custom connectors.' } });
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
