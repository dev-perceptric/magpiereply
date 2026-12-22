import { createHmac } from 'node:crypto';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { accessFor, connectionsForTurn, type AppsDeps } from '../src/apps.js';
import { decrypt, encrypt } from '../src/crypto.js';
import type { Db } from '../src/db.js';
import { createHttpApp } from '../src/http.js';
import { finishShopifyConnect, normalizeShop, shopifyAdminUrl, startShopifyConnect } from '../src/shopify-auth.js';
import { createTestTeam, ENCRYPTION_KEY, freshDb } from './helpers.js';

let db: Db;
const SECRET = 'shopify-secret';
const ENV = { SHOPIFY_CLIENT_ID: 'shopify-client', SHOPIFY_CLIENT_SECRET: SECRET };
const KEY = 'internal-key-that-is-at-least-32-chars';
const ACCOUNT_ID = 4;
// Shopify's expiring tokens: an hour for the access token, 90 days for the refresh token.
const ACCESS_SECONDS = 3600;
const REFRESH_SECONDS = 7_776_000;
const HOUR_MS = 3_600_000;
const ALMOST_AN_HOUR_MS = HOUR_MS - 100_000;
const A_SECOND_AGO = () => new Date(Date.now() - 1000);
// 32 random bytes in base64url.
const STATE_LENGTH = 43;
const SHA256_HEX_LENGTH = 64;

// A store's OAuth and Admin API, as Shopify answers them.
function fakeShopify(options: { refreshStatus?: number } = {}) {
  const calls: Array<{ url: string; body: string; headers: Record<string, string> }> = [];
  const fetchFn = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    const body = typeof init?.body === 'string' ? init.body : '';
    calls.push({ url, body, headers: Object.fromEntries(new Headers(init?.headers).entries()) });
    const json = (value: unknown, status = 200) => new Response(JSON.stringify(value), { status, headers: { 'content-type': 'application/json' } });
    if (url === 'https://acme.myshopify.com/admin/oauth/access_token') {
      const form = new URLSearchParams(body);
      if (form.get('grant_type') === 'refresh_token') {
        if (options.refreshStatus) return json({ error: 'invalid_token' }, options.refreshStatus);
        return json({ access_token: 'fresh-key', refresh_token: 'refresh-2', expires_in: ACCESS_SECONDS, refresh_token_expires_in: REFRESH_SECONDS });
      }
      return json({ access_token: 'store-key', refresh_token: 'refresh-1', expires_in: ACCESS_SECONDS, refresh_token_expires_in: REFRESH_SECONDS, scope: 'read_products,read_orders' });
    }
    if (url === 'https://acme.myshopify.com/admin/api/2026-10/graphql.json') return json({ data: { shop: { name: 'Acme' } } });
    return json({}, 404);
  }) as typeof fetch;
  return { fetchFn, calls };
}

const deps = (fetchFn: typeof fetch, env: Record<string, string> = ENV): AppsDeps => ({
  db,
  encryptionKey: ENCRYPTION_KEY,
  publicUrl: 'https://agent.example.com',
  env,
  fetch: fetchFn,
});

// Shopify signs the callback: HMAC-SHA256 of the other parameters, sorted by name and form-encoded, as its own
// libraries build it.
function signed(params: Record<string, string>, secret = SECRET): Record<string, string> {
  const message = new URLSearchParams(Object.entries(params).sort(([a], [b]) => a.localeCompare(b))).toString();
  return { ...params, hmac: createHmac('sha256', secret).update(message).digest('hex') };
}

async function startFor(teamId: number, fetchFn: typeof fetch) {
  const url = new URL(await startShopifyConnect(deps(fetchFn), teamId, 'acme'));
  return url.searchParams.get('state')!;
}

const callback = (state: string, extra: Record<string, string> = {}) =>
  signed({ code: 'code-1', host: 'YWNtZQ', shop: 'acme.myshopify.com', state, timestamp: String(Math.floor(Date.now() / 1000)), ...extra });

const http = (fetchFn: typeof fetch) =>
  createHttpApp({
    db,
    encryptionKey: ENCRYPTION_KEY,
    enqueueTurn: async () => true,
    healthCheck: async () => undefined,
    apps: { publicUrl: 'https://agent.example.com', env: ENV, fetch: fetchFn, publicAppUrl: 'https://app.example.com' },
    internal: {
      internalApiKey: KEY,
      publicUrl: 'https://agent.example.com',
      enqueueRead: async () => undefined,
      enqueueSync: async () => undefined,
      enqueueReplay: async () => undefined,
      enqueueQuestions: async () => undefined,
      apps: { publicUrl: 'https://agent.example.com', env: ENV, fetch: fetchFn },
    },
  });

beforeEach(async () => {
  db ??= await freshDb();
  await db.query('truncate agent.teams restart identity cascade');
});

afterAll(async () => {
  await db?.end();
});

describe('store addresses', () => {
  it('normalizes store addresses', () => {
    expect(normalizeShop('Acme')).toBe('acme.myshopify.com');
    expect(normalizeShop(' acme.myshopify.com ')).toBe('acme.myshopify.com');
    expect(normalizeShop('https://acme.myshopify.com/admin')).toBe('acme.myshopify.com');
    expect(normalizeShop('acme-store-2.myshopify.com/')).toBe('acme-store-2.myshopify.com');
    expect(normalizeShop('shop.acme.com')).toBeNull();
    expect(normalizeShop('acme.myshopify.com.evil.com')).toBeNull();
    expect(normalizeShop('-acme')).toBeNull();
    expect(normalizeShop('')).toBeNull();
  });

  it('gives the Admin API address for a store', () => {
    expect(shopifyAdminUrl('acme.myshopify.com')).toBe('https://acme.myshopify.com/admin/api/2026-10/graphql.json');
  });
});

describe('signing in to a store', () => {
  it('the authorize link asks for products and orders', async () => {
    const { teamId } = await createTestTeam(db);
    const { fetchFn } = fakeShopify();

    const url = new URL(await startShopifyConnect(deps(fetchFn), teamId, 'https://acme.myshopify.com/admin'));

    expect(url.origin + url.pathname).toBe('https://acme.myshopify.com/admin/oauth/authorize');
    expect(Object.fromEntries(url.searchParams)).toMatchObject({
      client_id: 'shopify-client',
      scope: 'read_products,read_orders',
      redirect_uri: 'https://agent.example.com/connect/callback',
    });
    expect(url.searchParams.get('state')).toHaveLength(STATE_LENGTH);
    const row = (await db.query('select provider, status, site, state_hash from agent.connections')).rows[0];
    expect(row).toMatchObject({ provider: 'shopify', status: 'pending', site: 'acme.myshopify.com' });
    expect(row.state_hash).not.toBeNull();
  });

  it('refuses a bad address and an installation without a Shopify app', async () => {
    const { teamId } = await createTestTeam(db);
    const { fetchFn } = fakeShopify();

    await expect(startShopifyConnect(deps(fetchFn), teamId, 'shop.acme.com')).rejects.toThrow('Enter your store address, like name.myshopify.com');
    await expect(startShopifyConnect(deps(fetchFn, {}), teamId, 'acme')).rejects.toThrow("Shopify isn't set up on this installation yet.");
  });

  it('a callback with a wrong hmac is refused', async () => {
    const { teamId } = await createTestTeam(db, { accountId: ACCOUNT_ID });
    const { fetchFn, calls } = fakeShopify();
    const state = await startFor(teamId, fetchFn);

    const outcome = await finishShopifyConnect(deps(fetchFn), callback(state, { hmac: 'f'.repeat(SHA256_HEX_LENGTH) }));

    expect(outcome).toMatchObject({ accountId: ACCOUNT_ID, provider: 'shopify', ok: false });
    expect(calls).toHaveLength(0);
    const row = (await db.query('select status, access_token_enc from agent.connections')).rows[0];
    expect(row).toEqual({ status: 'failed', access_token_enc: null });
  });

  it('remembers which store the team connected, and since when, for privacy requests', async () => {
    const { teamId } = await createTestTeam(db);
    const { fetchFn } = fakeShopify();
    const stores = async () => (await db.query('select team_id, shop, connected_at from agent.shopify_stores')).rows;

    const state = await startFor(teamId, fetchFn);
    expect(await stores()).toEqual([]);
    await finishShopifyConnect(deps(fetchFn), callback(state));
    expect(await stores()).toEqual([{ team_id: String(teamId), shop: 'acme.myshopify.com', connected_at: expect.any(Date) }]);

    // Signing in again starts the clock again, so an old deletion request can't touch the new connection.
    await db.query("update agent.shopify_stores set connected_at = '2026-01-01'");
    await finishShopifyConnect(deps(fetchFn), callback(await startFor(teamId, fetchFn)));
    expect((await stores())[0].connected_at.getTime()).toBeGreaterThan(new Date('2026-02-01').getTime());
  });

  it('a callback whose values need encoding is accepted', async () => {
    const { teamId } = await createTestTeam(db);
    const { fetchFn } = fakeShopify();
    const state = await startFor(teamId, fetchFn);

    const outcome = await finishShopifyConnect(deps(fetchFn), callback(state, { host: 'YWNt ZQ+x==' }));

    expect(outcome.ok).toBe(true);
  });

  it('a Shopify sign-in that comes back without an hmac is refused', async () => {
    const { teamId } = await createTestTeam(db, { accountId: ACCOUNT_ID });
    const { fetchFn } = fakeShopify();
    const state = await startFor(teamId, fetchFn);

    const response = await http(fetchFn).request(`/connect/callback?code=code-1&state=${state}`);

    const back = new URL(response.headers.get('location')!);
    expect(Object.fromEntries(back.searchParams)).toEqual({
      tab: 'connectors',
      app: 'shopify',
      result: 'failed',
      message: "This sign-in couldn't be checked. Start again.",
    });
  });

  it('a callback for another store is refused', async () => {
    const { teamId } = await createTestTeam(db);
    const { fetchFn, calls } = fakeShopify();
    const state = await startFor(teamId, fetchFn);

    const outcome = await finishShopifyConnect(deps(fetchFn), callback(state, { shop: 'other.myshopify.com' }));

    expect(outcome.ok).toBe(false);
    expect(calls).toHaveLength(0);
  });

  it('a good callback saves both tokens and the store', async () => {
    const { teamId } = await createTestTeam(db, { accountId: ACCOUNT_ID });
    const { fetchFn, calls } = fakeShopify();
    const state = await startFor(teamId, fetchFn);

    const outcome = await finishShopifyConnect(deps(fetchFn), callback(state));

    expect(outcome).toEqual({ accountId: ACCOUNT_ID, provider: 'shopify', ok: true, message: 'Shopify is connected.' });
    const token = calls.find(call => call.url.endsWith('/admin/oauth/access_token'))!;
    expect(Object.fromEntries(new URLSearchParams(token.body))).toEqual({
      client_id: 'shopify-client',
      client_secret: SECRET,
      code: 'code-1',
      expiring: '1',
    });
    const test = calls.find(call => call.url.endsWith('/graphql.json'))!;
    expect(test.headers['x-shopify-access-token']).toBe('store-key');
    expect(JSON.parse(test.body)).toEqual({ query: '{ shop { name } }' });

    const row = (await db.query('select * from agent.connections')).rows[0];
    expect(row.status).toBe('connected');
    expect(row.site).toBe('acme.myshopify.com');
    expect(row.state_hash).toBeNull();
    expect(decrypt(row.access_token_enc, ENCRYPTION_KEY)).toBe('store-key');
    expect(decrypt(row.refresh_token_enc, ENCRYPTION_KEY)).toBe('refresh-1');
    expect(row.expires_at.getTime()).toBeGreaterThan(Date.now() + ALMOST_AN_HOUR_MS);
  });

  it('a used state cannot be replayed', async () => {
    const { teamId } = await createTestTeam(db);
    const { fetchFn } = fakeShopify();
    const state = await startFor(teamId, fetchFn);
    const query = callback(state);

    expect((await finishShopifyConnect(deps(fetchFn), query)).ok).toBe(true);
    expect(await finishShopifyConnect(deps(fetchFn), query)).toMatchObject({ accountId: null, ok: false });
  });
});

async function connectedStore(teamId: number, expiresAt: Date) {
  await db.query(
    `insert into agent.connections (team_id, provider, status, access_token_enc, refresh_token_enc, expires_at, site, connected_at)
     values ($1, 'shopify', 'connected', $2, $3, $4, 'acme.myshopify.com', now())`,
    [teamId, encrypt('old-key', ENCRYPTION_KEY), encrypt('refresh-1', ENCRYPTION_KEY), expiresAt],
  );
}

describe('keys for a connected store', () => {
  it('accessFor refreshes Shopify and saves the new pair', async () => {
    const { teamId } = await createTestTeam(db);
    await connectedStore(teamId, A_SECOND_AGO());
    const { fetchFn, calls } = fakeShopify();

    expect(await accessFor(deps(fetchFn), teamId, 'shopify')).toEqual({ token: 'fresh-key', site: 'acme.myshopify.com' });

    expect(calls).toHaveLength(1);
    expect(Object.fromEntries(new URLSearchParams(calls[0]!.body))).toEqual({
      client_id: 'shopify-client',
      client_secret: SECRET,
      grant_type: 'refresh_token',
      refresh_token: 'refresh-1',
    });
    const row = (await db.query('select access_token_enc, refresh_token_enc, expires_at from agent.connections')).rows[0];
    expect(decrypt(row.access_token_enc, ENCRYPTION_KEY)).toBe('fresh-key');
    expect(decrypt(row.refresh_token_enc, ENCRYPTION_KEY)).toBe('refresh-2');
    expect(row.expires_at.getTime()).toBeGreaterThan(Date.now() + ALMOST_AN_HOUR_MS);
  });

  it('a refused refresh means signing in to Shopify again', async () => {
    const { teamId } = await createTestTeam(db);
    await connectedStore(teamId, A_SECOND_AGO());
    const { fetchFn } = fakeShopify({ refreshStatus: 401 });

    expect(await accessFor(deps(fetchFn), teamId, 'shopify')).toBeNull();
    expect((await db.query('select status, error from agent.connections')).rows[0]).toEqual({ status: 'failed', error: 'Sign in to Shopify again.' });
  });

  it('a refresh that lost a race to another refresh uses the winner\'s key', async () => {
    const { teamId } = await createTestTeam(db);
    await connectedStore(teamId, A_SECOND_AGO());
    // Another job refreshes first: Shopify rotated the refresh token, so this one's refresh is refused.
    const fetchFn = (async () => {
      await db.query('update agent.connections set access_token_enc = $1, refresh_token_enc = $2, expires_at = $3', [
        encrypt('winner-key', ENCRYPTION_KEY),
        encrypt('refresh-2', ENCRYPTION_KEY),
        new Date(Date.now() + HOUR_MS),
      ]);
      return new Response(JSON.stringify({ error: 'invalid_grant' }), { status: 400 });
    }) as typeof fetch;

    expect(await accessFor(deps(fetchFn), teamId, 'shopify')).toEqual({ token: 'winner-key', site: 'acme.myshopify.com' });
    expect((await db.query('select status, error from agent.connections')).rows[0]).toEqual({ status: 'connected', error: null });
  });

  it('Shopify being down leaves the connection alone so the job retries', async () => {
    const { teamId } = await createTestTeam(db);
    await connectedStore(teamId, A_SECOND_AGO());
    const { fetchFn } = fakeShopify({ refreshStatus: 503 });

    await expect(accessFor(deps(fetchFn), teamId, 'shopify')).rejects.toThrow();
    expect((await db.query('select status from agent.connections')).rows[0]).toEqual({ status: 'connected' });
  });

  it('a turn gets the store Admin API address', async () => {
    const { teamId } = await createTestTeam(db);
    await connectedStore(teamId, new Date(Date.now() + HOUR_MS));
    const { fetchFn } = fakeShopify();

    const [c] = await connectionsForTurn(deps(fetchFn), teamId);

    expect(c).toEqual({ provider: 'shopify', url: 'https://acme.myshopify.com/admin/api/2026-10/graphql.json', token: 'old-key' });
  });
});

describe('routes', () => {
  const post = (body: unknown) => ({
    method: 'POST',
    headers: { authorization: `Bearer ${KEY}`, 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });

  it('connecting Shopify takes the store address', async () => {
    await createTestTeam(db, { accountId: ACCOUNT_ID });
    const app = http(fakeShopify().fetchFn);

    const bad = await app.request(`/internal/accounts/${ACCOUNT_ID}/apps/shopify/connect`, post({ shop: 'shop.acme.com' }));
    expect(bad.status).toBe(422);
    expect(await bad.json()).toEqual({ error: 'Enter your store address, like name.myshopify.com' });
    expect((await app.request(`/internal/accounts/${ACCOUNT_ID}/apps/shopify/connect`, post({}))).status).toBe(422);

    const good = await app.request(`/internal/accounts/${ACCOUNT_ID}/apps/shopify/connect`, post({ shop: 'acme' }));
    expect(good.status).toBe(200);
    expect(new URL(((await good.json()) as { authorize_url: string }).authorize_url).host).toBe('acme.myshopify.com');
  });

  it("the callback finishes Shopify's sign-in and sends the admin back", async () => {
    const { teamId } = await createTestTeam(db, { accountId: ACCOUNT_ID });
    const { fetchFn } = fakeShopify();
    const state = await startFor(teamId, fetchFn);

    const response = await http(fetchFn).request(`/connect/callback?${new URLSearchParams(callback(state))}`);

    expect(response.status).toBe(302);
    const back = new URL(response.headers.get('location')!);
    // Shopify is used for lookups too, so it returns to the Data page; the dashboard passes an import's sign-in on.
    expect(back.pathname).toBe(`/app/accounts/${ACCOUNT_ID}/ai-agent/data`);
    expect(Object.fromEntries(back.searchParams)).toEqual({ tab: 'connectors', app: 'shopify', result: 'connected', message: 'Shopify is connected.' });
  });
});
