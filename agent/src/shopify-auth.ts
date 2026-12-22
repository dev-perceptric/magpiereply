import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { AppError, callbackUrl, configured, PROVIDERS, saveTokens, SIGN_IN_MINUTES, type AppsDeps, type ConnectOutcome, type TokenAnswer } from './apps.js';
import { hashHookId } from './crypto.js';

// Shopify signs in per store with its own OAuth (no MCP discovery, no PKCE, an HMAC-signed callback) and is read
// through the store's Admin GraphQL API. The team types its store address; the sign-in and token URLs are built from it.

export const SHOPIFY_API_VERSION = '2026-10';
const SCOPE = 'read_products,read_orders';
const HTTP_TIMEOUT_MS = 15_000;
const STATE_BYTES = 32;
const MINUTE_MS = 60_000;
// A store's myshopify.com address: matches "acme-2.myshopify.com", rejects "shop.acme.com" and "-acme.myshopify.com".
const STORE_ADDRESS = /^[a-z0-9][a-z0-9-]*\.myshopify\.com$/;
// Shopify answers these when a refresh token is no longer good; the store owner has to sign in again.
const SIGN_IN_LOST_STATUSES = [400, 401];

export const BAD_SHOP_MESSAGE = 'Enter your store address, like name.myshopify.com';
export const SHOPIFY_SIGN_IN_AGAIN = 'Sign in to Shopify again.';

export function shopifyAdminUrl(shop: string): string {
  return `https://${shop}/admin/api/${SHOPIFY_API_VERSION}/graphql.json`;
}

// Accepts `name`, `name.myshopify.com` or a full address on it. Returns `name.myshopify.com`, or null for anything
// else (custom domains included: Shopify's sign-in runs on the myshopify.com address).
export function normalizeShop(input: string): string | null {
  const host = input
    .trim()
    .toLowerCase()
    // Drops a leading scheme: "https://acme.myshopify.com/admin" becomes "acme.myshopify.com/admin"; "acme" stays.
    .replace(/^https?:\/\//, '')
    .split('/')[0] ?? '';
  const shop = host.includes('.') ? host : `${host}.myshopify.com`;
  return STORE_ADDRESS.test(shop) ? shop : null;
}

function clientOf(deps: AppsDeps): { id: string; secret: string } {
  const fromEnv = PROVIDERS.shopify.clientFromEnv!;
  const id = deps.env[fromEnv.id];
  const secret = deps.env[fromEnv.secret];
  if (!id || !secret) throw new AppError("Shopify isn't set up on this installation yet.");
  return { id, secret };
}

// Starts a sign-in to one store: returns the store's page where its owner approves MagpieReply. Connecting a
// different store than the connected one leaves the old keys unused until the new sign-in finishes.
export async function startShopifyConnect(deps: AppsDeps, teamId: number, input: string): Promise<string> {
  const shop = normalizeShop(input);
  if (!shop) throw new AppError(BAD_SHOP_MESSAGE);
  if (!configured(deps, 'shopify')) throw new AppError("Shopify isn't set up on this installation yet.");
  const client = clientOf(deps);
  const state = randomBytes(STATE_BYTES).toString('base64url');
  await deps.db.query(
    `insert into agent.connections (team_id, provider, status, state_hash, site, created_at)
     values ($1, 'shopify', 'pending', $2, $3, now())
     on conflict (team_id, provider) do update set state_hash = excluded.state_hash, created_at = now(), error = null,
       status = case when agent.connections.status = 'connected' and agent.connections.site = excluded.site then 'connected' else 'pending' end,
       site = excluded.site`,
    [teamId, hashHookId(state), shop],
  );
  const url = new URL(`https://${shop}/admin/oauth/authorize`);
  url.search = new URLSearchParams({ client_id: client.id, scope: SCOPE, redirect_uri: callbackUrl(deps), state }).toString();
  return url.toString();
}

// Shopify's callback signature: HMAC-SHA256, keyed by the app's secret, of every other parameter sorted by name and
// form-encoded, the way Shopify's own libraries build it.
function validHmac(query: Record<string, string>, secret: string): boolean {
  if (!query.hmac) return false;
  const signedPairs = Object.entries(query)
    .filter(([key]) => key !== 'hmac' && key !== 'signature')
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  const message = new URLSearchParams(signedPairs).toString();
  const expected = Buffer.from(createHmac('sha256', secret).update(message).digest('hex'));
  const given = Buffer.from(query.hmac);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

async function tokenCall(deps: AppsDeps, shop: string, fields: Record<string, string>): Promise<Response> {
  const client = clientOf(deps);
  return (deps.fetch ?? fetch)(`https://${shop}/admin/oauth/access_token`, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded', accept: 'application/json' },
    body: new URLSearchParams({ client_id: client.id, client_secret: client.secret, ...fields }).toString(),
    signal: AbortSignal.timeout(HTTP_TIMEOUT_MS),
  });
}

async function tokensFrom(response: Response): Promise<TokenAnswer | null> {
  const body = (await response.json().catch(() => null)) as TokenAnswer | null;
  return response.ok && body?.access_token ? body : null;
}

// Checks the new key can read the store.
async function readShopName(deps: AppsDeps, shop: string, token: string): Promise<void> {
  const response = await (deps.fetch ?? fetch)(shopifyAdminUrl(shop), {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json', 'x-shopify-access-token': token },
    body: JSON.stringify({ query: '{ shop { name } }' }),
    signal: AbortSignal.timeout(HTTP_TIMEOUT_MS),
  });
  const body = (await response.json().catch(() => null)) as { data?: { shop?: { name?: string } } } | null;
  if (!response.ok || !body?.data?.shop?.name) throw new AppError("MagpieReply couldn't read this store.");
}

// The store sends the owner back here with a code. Returns where the admin goes next, like finishConnect.
export async function finishShopifyConnect(deps: AppsDeps, query: Record<string, string>): Promise<ConnectOutcome> {
  if (!query.state) return { accountId: null, provider: null, ok: false, message: 'This sign-in link is missing its state.' };
  const found = await deps.db.query<{ id: string; team_id: string; account_id: string; site: string | null; created_at: Date }>(
    `select c.id, c.team_id, t.account_id, c.site, c.created_at from agent.connections c
     join agent.teams t on t.id = c.team_id where c.state_hash = $1 and c.provider = 'shopify'`,
    [hashHookId(query.state)],
  );
  const row = found.rows[0];
  if (!row) return { accountId: null, provider: null, ok: false, message: 'This sign-in expired. Start again from Settings.' };
  const accountId = Number(row.account_id);
  const fail = async (message: string): Promise<ConnectOutcome> => {
    await deps.db.query(
      "update agent.connections set state_hash = null, error = $2, status = case when status = 'connected' then status else 'failed' end where id = $1",
      [row.id, message],
    );
    return { accountId, provider: 'shopify', ok: false, message };
  };
  if (Date.now() - row.created_at.getTime() > SIGN_IN_MINUTES * MINUTE_MS) return fail('This sign-in expired. Start again.');

  try {
    if (!validHmac(query, clientOf(deps).secret)) return fail("This sign-in couldn't be checked. Start again.");
    if (!row.site || query.shop !== row.site) return fail("This sign-in came back from a different store. Start again.");
    if (!query.code) return fail("The sign-in didn't finish.");
    const tokens = await tokensFrom(await tokenCall(deps, row.site, { code: query.code, expiring: '1' }));
    if (!tokens) return fail("Shopify didn't finish the sign-in. Try again.");
    await readShopName(deps, row.site, tokens.access_token!);
    await saveTokens(deps, Number(row.id), tokens, null);
    // Kept apart from the connection: Shopify's privacy requests can come after the team disconnects.
    await deps.db.query(
      `insert into agent.shopify_stores (team_id, shop) values ($1, $2)
       on conflict (team_id, shop) do update set connected_at = now()`,
      [row.team_id, row.site],
    );
    return { accountId, provider: 'shopify', ok: true, message: 'Shopify is connected.' };
  } catch (error) {
    return fail(error instanceof AppError ? error.message : "Shopify didn't answer. Try again.");
  }
}

// A new key pair for a store. Throws AppError when the store owner has to sign in again, and a plain error when
// Shopify is down, so the caller's job is retried.
export async function refreshShopify(deps: AppsDeps, shop: string, refreshToken: string): Promise<TokenAnswer> {
  const response = await tokenCall(deps, shop, { grant_type: 'refresh_token', refresh_token: refreshToken });
  if (SIGN_IN_LOST_STATUSES.includes(response.status)) throw new AppError(SHOPIFY_SIGN_IN_AGAIN);
  const tokens = await tokensFrom(response);
  if (!tokens) throw new Error(`Shopify refresh failed (${response.status}).`);
  return tokens;
}
