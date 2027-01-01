import { createHash, randomBytes } from 'node:crypto';
import { ComposioError, createSignIn, isActive, removeAccount } from './composio.js';
import { decrypt, encrypt, hashHookId } from './crypto.js';
import type { Db } from './db.js';
import { hubspotSwitches } from './lookups/hubspot.js';
import { refreshShopify, SHOPIFY_SIGN_IN_AGAIN, shopifyAdminUrl } from './shopify-auth.js';
import type { Lookup } from './imports/public-fetch.js';
import type { ImportKind } from './sources.js';

// The apps a team can connect. Most go through their own MCP server: Stripe, Linear, Notion, Intercom and Atlassian let
// any app register itself, so they work with no setup. Shopify has no MCP server for a store: it signs in per store
// with its own OAuth (shopify-auth.ts) and is read through the store's Admin API, with a client id and secret from the
// environment. HubSpot is signed in to and read through Composio (composio.ts), which keeps its keys.

export type Provider = 'stripe' | 'linear' | 'hubspot' | 'shopify' | 'notion' | 'intercom' | 'atlassian' | 'calcom' | 'statuspage';

// Apps an admin connects by pasting a key from the app's own settings (lookups/key-apps.ts).
export const KEY_PROVIDERS = ['calcom', 'statuspage'] as const satisfies Provider[];
export type KeyProvider = (typeof KEY_PROVIDERS)[number];

// Read at a public address, so the admin gives that and there is no key.
export function takesAddress(provider: Provider): boolean {
  return provider === 'statuspage';
}

export function isKeyProvider(provider: string): provider is KeyProvider {
  return (KEY_PROVIDERS as readonly string[]).includes(provider);
}

export interface ProviderInfo {
  name: string;
  // Null for Shopify, which has no MCP server for a store, and for apps read through Composio or with a pasted key.
  mcpUrl: string | null;
  scope: string;
  // Set when the app has no self-registration and needs a client from its developer dashboard.
  clientFromEnv?: { id: string; secret: string };
  // Set when Composio signs in to the app and runs its tools: the environment name of its auth config id.
  composioAuthConfig?: string;
  // Lookups: Magpie calls the app's tools during a conversation, and the app shows on the Connectors page. Imports: the
  // app's content is read into Magpie's knowledge from the Content page.
  usedFor: Array<'lookups' | 'imports'>;
}

export const PROVIDERS: Record<Provider, ProviderInfo> = {
  stripe: { name: 'Stripe', mcpUrl: 'https://mcp.stripe.com', scope: 'mcp', usedFor: ['lookups'] },
  linear: { name: 'Linear', mcpUrl: 'https://mcp.linear.app/mcp', scope: 'read', usedFor: ['lookups'] },
  hubspot: { name: 'HubSpot', mcpUrl: null, scope: '', composioAuthConfig: 'COMPOSIO_HUBSPOT_AUTH_CONFIG_ID', usedFor: ['lookups'] },
  shopify: {
    name: 'Shopify',
    mcpUrl: null,
    scope: '',
    clientFromEnv: { id: 'SHOPIFY_CLIENT_ID', secret: 'SHOPIFY_CLIENT_SECRET' },
    usedFor: ['lookups', 'imports'],
  },
  calcom: { name: 'Cal.com', mcpUrl: null, scope: '', usedFor: ['lookups'] },
  statuspage: { name: 'Status page', mcpUrl: null, scope: '', usedFor: ['lookups'] },
  notion: { name: 'Notion', mcpUrl: 'https://mcp.notion.com/mcp', scope: '', usedFor: ['imports'] },
  intercom: { name: 'Intercom', mcpUrl: 'https://mcp.intercom.com/mcp', scope: 'mcp', usedFor: ['imports'] },
  atlassian: {
    name: 'Atlassian',
    mcpUrl: 'https://mcp.atlassian.com/v2/mcp',
    scope: 'read:me offline_access read:confluence:agent-interface search:confluence:agent-interface',
    usedFor: ['imports'],
  },
};

// The app each import signs in to. Zendesk reads public help centers and needs no sign-in.
export const IMPORT_PROVIDER: Record<Exclude<ImportKind, 'zendesk'>, Provider> = {
  shopify: 'shopify',
  intercom: 'intercom',
  notion: 'notion',
  confluence: 'atlassian',
};

// What the team calls the app an import signs in to. Confluence is signed in through Atlassian.
export function importAppName(kind: Exclude<ImportKind, 'zendesk'>): string {
  return kind === 'confluence' ? 'Confluence' : PROVIDERS[IMPORT_PROVIDER[kind]].name;
}

function usedForLookups(provider: Provider): boolean {
  return PROVIDERS[provider].usedFor.includes('lookups');
}

export function mcpUrlFor(provider: Provider): string {
  const url = PROVIDERS[provider].mcpUrl;
  if (!url) throw new AppError(`${PROVIDERS[provider].name} doesn't sign in through MCP.`);
  return url;
}

export function isProvider(value: string): value is Provider {
  return Object.hasOwn(PROVIDERS, value);
}

// A sign-in that isn't finished in this long has to start again.
export const SIGN_IN_MINUTES = 15;
// Keys are refreshed when they have less than this left.
const REFRESH_MARGIN_MS = 5 * 60_000;
const HTTP_TIMEOUT_MS = 15_000;

export interface AuthServer {
  issuer: string;
  authorization_endpoint: string;
  token_endpoint: string;
  registration_endpoint?: string;
  revocation_endpoint?: string;
}

export interface AppsDeps {
  db: Db;
  encryptionKey: string;
  // This service's public address; the providers send people back to /connect/callback on it.
  publicUrl: string;
  env: Record<string, string | undefined>;
  fetch?: typeof fetch;
  // Resolves the hosts of custom connectors; tests swap it.
  lookupHost?: Lookup;
}

export class AppError extends Error {}

// The provider is busy or down. Its sign-in still works once it's back.
class ProviderDownError extends AppError {}

async function getJson<T>(deps: AppsDeps, url: string): Promise<T | null> {
  const response = await (deps.fetch ?? fetch)(url, { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(HTTP_TIMEOUT_MS) });
  if (!response.ok) return null;
  return (await response.json().catch(() => null)) as T | null;
}

function wellKnown(base: string, name: string): string {
  const url = new URL(base);
  const path = url.pathname === '/' ? '' : url.pathname.replace(/\/$/, '');
  return `${url.origin}/.well-known/${name}${path}`;
}

// MCP's discovery: the server names its sign-in server, which describes itself (RFC 9728, then RFC 8414).
export async function discover(deps: AppsDeps, provider: Provider): Promise<{ resource: string; server: AuthServer }> {
  const mcpUrl = mcpUrlFor(provider);
  const resourceMeta =
    (await getJson<{ resource?: string; authorization_servers?: string[] }>(deps, wellKnown(mcpUrl, 'oauth-protected-resource'))) ??
    (await getJson<{ resource?: string; authorization_servers?: string[] }>(deps, `${new URL(mcpUrl).origin}/.well-known/oauth-protected-resource`));
  const issuer = resourceMeta?.authorization_servers?.[0] ?? new URL(mcpUrl).origin;
  for (const candidate of [wellKnown(issuer, 'oauth-authorization-server'), `${issuer.replace(/\/$/, '')}/.well-known/oauth-authorization-server`, wellKnown(new URL(mcpUrl).origin, 'oauth-authorization-server')]) {
    const server = await getJson<AuthServer>(deps, candidate);
    if (server?.authorization_endpoint && server.token_endpoint) return { resource: resourceMeta?.resource ?? mcpUrl, server };
  }
  throw new ProviderDownError(`${PROVIDERS[provider].name} didn't describe its sign-in.`);
}

export function callbackUrl(deps: AppsDeps): string {
  return new URL('/connect/callback', deps.publicUrl).toString();
}

// Whether the app can be connected here: self-registration, or a client or Composio key from the environment.
export function configured(deps: AppsDeps, provider: Provider): boolean {
  const { clientFromEnv: fromEnv, composioAuthConfig } = PROVIDERS[provider];
  if (composioAuthConfig) return Boolean(deps.env.COMPOSIO_API_KEY && deps.env[composioAuthConfig]);
  return !fromEnv || Boolean(deps.env[fromEnv.id] && deps.env[fromEnv.secret]);
}

async function clientFor(deps: AppsDeps, provider: Provider, server: AuthServer): Promise<{ id: string; secret: string | null }> {
  const fromEnv = PROVIDERS[provider].clientFromEnv;
  if (fromEnv) {
    const id = deps.env[fromEnv.id];
    const secret = deps.env[fromEnv.secret];
    if (!id || !secret) throw new AppError(`${PROVIDERS[provider].name} isn't set up on this installation yet.`);
    return { id, secret };
  }
  const redirect = callbackUrl(deps);
  const saved = await deps.db.query<{ client_id: string; client_secret_enc: string | null }>(
    'select client_id, client_secret_enc from agent.oauth_clients where provider = $1 and redirect_uri = $2',
    [provider, redirect],
  );
  if (saved.rows[0]) {
    const row = saved.rows[0];
    return { id: row.client_id, secret: row.client_secret_enc ? decrypt(row.client_secret_enc, deps.encryptionKey) : null };
  }
  if (!server.registration_endpoint) throw new AppError(`${PROVIDERS[provider].name} needs an app made in its developer dashboard.`);
  const response = await (deps.fetch ?? fetch)(server.registration_endpoint, {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({
      client_name: 'MagpieReply',
      redirect_uris: [redirect],
      grant_types: ['authorization_code', 'refresh_token'],
      response_types: ['code'],
      token_endpoint_auth_method: 'none',
      ...(PROVIDERS[provider].scope ? { scope: PROVIDERS[provider].scope } : {}),
    }),
    signal: AbortSignal.timeout(HTTP_TIMEOUT_MS),
  });
  const body = (await response.json().catch(() => null)) as { client_id?: string; client_secret?: string } | null;
  if (!response.ok || !body?.client_id) throw new AppError(`${PROVIDERS[provider].name} refused to register MagpieReply.`);
  await deps.db.query(
    `insert into agent.oauth_clients (provider, client_id, client_secret_enc, redirect_uri) values ($1, $2, $3, $4)
     on conflict (provider) do update set client_id = excluded.client_id, client_secret_enc = excluded.client_secret_enc,
       redirect_uri = excluded.redirect_uri, created_at = now()`,
    [provider, body.client_id, body.client_secret ? encrypt(body.client_secret, deps.encryptionKey) : null, redirect],
  );
  return { id: body.client_id, secret: body.client_secret ?? null };
}

function pkce(): { verifier: string; challenge: string } {
  const verifier = randomBytes(32).toString('base64url');
  return { verifier, challenge: createHash('sha256').update(verifier).digest('base64url') };
}

// Starts a sign-in: returns the provider's page where an admin approves MagpieReply. The state in the address ties the
// answer back to this team, and only its hash is stored.
export async function startConnect(deps: AppsDeps, teamId: number, provider: Provider): Promise<string> {
  if (!configured(deps, provider)) throw new AppError(`${PROVIDERS[provider].name} isn't set up on this installation yet.`);
  if (PROVIDERS[provider].composioAuthConfig) return startComposioConnect(deps, teamId, provider);
  const { resource, server } = await discover(deps, provider);
  const client = await clientFor(deps, provider, server);
  const state = randomBytes(32).toString('base64url');
  const { verifier, challenge } = pkce();
  await deps.db.query(
    `insert into agent.connections (team_id, provider, status, state_hash, code_verifier_enc, created_at)
     values ($1, $2, 'pending', $3, $4, now())
     on conflict (team_id, provider) do update set state_hash = excluded.state_hash, code_verifier_enc = excluded.code_verifier_enc,
       created_at = now(), error = null,
       status = case when agent.connections.status = 'connected' then 'connected' else 'pending' end`,
    [teamId, provider, hashHookId(state), encrypt(verifier, deps.encryptionKey)],
  );
  const url = new URL(server.authorization_endpoint);
  url.search = new URLSearchParams({
    response_type: 'code',
    client_id: client.id,
    redirect_uri: callbackUrl(deps),
    state,
    code_challenge: challenge,
    code_challenge_method: 'S256',
    resource,
    ...(PROVIDERS[provider].scope ? { scope: PROVIDERS[provider].scope } : {}),
  }).toString();
  return url.toString();
}

// Starts a sign-in through Composio. The state goes in the address it sends the admin back to.
async function startComposioConnect(deps: AppsDeps, teamId: number, provider: Provider): Promise<string> {
  const state = randomBytes(32).toString('base64url');
  const back = new URL('/connect/composio', deps.publicUrl);
  back.searchParams.set('state', state);
  const authConfigId = deps.env[PROVIDERS[provider].composioAuthConfig!]!;
  const signIn = await createSignIn(deps, teamId, authConfigId, back.toString()).catch(error => {
    if (error instanceof ComposioError) throw new AppError(`Couldn't open ${PROVIDERS[provider].name}'s sign-in. Try again.`);
    throw error;
  });
  await deps.db.query(
    `insert into agent.connections (team_id, provider, status, state_hash, pending_external_id, created_at)
     values ($1, $2, 'pending', $3, $4, now())
     on conflict (team_id, provider) do update set state_hash = excluded.state_hash,
       pending_external_id = excluded.pending_external_id, created_at = now(), error = null,
       status = case when agent.connections.status = 'connected' then 'connected' else 'pending' end`,
    [teamId, provider, hashHookId(state), signIn.accountId],
  );
  return signIn.url;
}

export interface TokenAnswer {
  access_token?: string;
  refresh_token?: string;
  expires_in?: number;
  error?: string;
  error_description?: string;
}

async function tokenRequest(deps: AppsDeps, server: AuthServer, client: { id: string; secret: string | null }, fields: Record<string, string>): Promise<TokenAnswer> {
  const response = await (deps.fetch ?? fetch)(server.token_endpoint, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded', accept: 'application/json' },
    body: new URLSearchParams({ ...fields, client_id: client.id, ...(client.secret ? { client_secret: client.secret } : {}) }).toString(),
    signal: AbortSignal.timeout(HTTP_TIMEOUT_MS),
  });
  const body = ((await response.json().catch(() => null)) ?? {}) as TokenAnswer;
  if (!response.ok || !body.access_token) {
    const isDown = response.status === 429 || response.status >= 500;
    throw new (isDown ? ProviderDownError : AppError)(body.error_description ?? body.error ?? `Sign-in failed (${response.status}).`);
  }
  return body;
}

export async function saveTokens(deps: AppsDeps, connectionId: number, tokens: TokenAnswer, keepRefresh: string | null): Promise<void> {
  const refresh = tokens.refresh_token ?? keepRefresh;
  await deps.db.query(
    `update agent.connections set status = 'connected', error = null, state_hash = null, code_verifier_enc = null,
       access_token_enc = $2, refresh_token_enc = $3, expires_at = $4, connected_at = coalesce(connected_at, now())
     where id = $1`,
    [
      connectionId,
      encrypt(tokens.access_token!, deps.encryptionKey),
      refresh ? encrypt(refresh, deps.encryptionKey) : null,
      tokens.expires_in ? new Date(Date.now() + tokens.expires_in * 1000) : null,
    ],
  );
}

export async function connectWithKey(deps: AppsDeps, teamId: number, provider: KeyProvider, key: string): Promise<void> {
  await deps.db.query(
    `insert into agent.connections (team_id, provider, status, access_token_enc, connected_at) values ($1, $2, 'connected', $3, now())
     on conflict (team_id, provider) do update set status = 'connected', error = null, access_token_enc = excluded.access_token_enc, connected_at = now()`,
    [teamId, provider, encrypt(key, deps.encryptionKey)],
  );
}

export interface ConnectOutcome {
  accountId: number | null;
  provider: Provider | null;
  ok: boolean;
  message: string;
}

// The provider sends the admin back here with a code. Returns where the admin goes next (the app's settings page).
export async function finishConnect(
  deps: AppsDeps,
  query: { code?: string; state?: string; error?: string },
  testConnection: (provider: Provider, accessToken: string) => Promise<number>,
): Promise<ConnectOutcome> {
  if (!query.state) return { accountId: null, provider: null, ok: false, message: 'This sign-in link is missing its state.' };
  const found = await deps.db.query<{ id: string; provider: Provider; account_id: string; code_verifier_enc: string; created_at: Date }>(
    `select c.id, c.provider, t.account_id, c.code_verifier_enc, c.created_at from agent.connections c
     join agent.teams t on t.id = c.team_id where c.state_hash = $1`,
    [hashHookId(query.state)],
  );
  const row = found.rows[0];
  if (!row) return { accountId: null, provider: null, ok: false, message: 'This sign-in expired. Start again from Settings.' };
  const accountId = Number(row.account_id);
  const fail = async (message: string) => {
    await deps.db.query(
      "update agent.connections set state_hash = null, code_verifier_enc = null, error = $2, status = case when status = 'connected' then status else 'failed' end where id = $1",
      [row.id, message],
    );
    return { accountId, provider: row.provider, ok: false, message };
  };
  // Shopify's real callbacks carry an hmac and go to finishShopifyConnect; one that reaches here is unsigned.
  if (row.provider === 'shopify') return fail("This sign-in couldn't be checked. Start again.");
  if (Date.now() - row.created_at.getTime() > SIGN_IN_MINUTES * 60_000) return fail('This sign-in expired. Start again.');
  if (query.error || !query.code) return fail(query.error === 'access_denied' ? 'The sign-in was cancelled.' : "The sign-in didn't finish.");

  try {
    const { resource, server } = await discover(deps, row.provider);
    const client = await clientFor(deps, row.provider, server);
    const tokens = await tokenRequest(deps, server, client, {
      grant_type: 'authorization_code',
      code: query.code,
      redirect_uri: callbackUrl(deps),
      code_verifier: decrypt(row.code_verifier_enc, deps.encryptionKey),
      resource,
    });
    const tools = await testConnection(row.provider, tokens.access_token!);
    await saveTokens(deps, Number(row.id), tokens, null);
    await deps.db.query('update agent.connections set tool_count = $2 where id = $1', [row.id, tools]);
    return { accountId, provider: row.provider, ok: true, message: `${PROVIDERS[row.provider].name} is connected.` };
  } catch (error) {
    return fail(error instanceof AppError ? error.message : `${PROVIDERS[row.provider].name} didn't answer. Try again.`);
  }
}

// Composio sends the admin back here. The account checked is the one this sign-in made, never the id in the address.
export async function finishComposioConnect(deps: AppsDeps, query: { state?: string; status?: string }): Promise<ConnectOutcome> {
  if (!query.state) return { accountId: null, provider: null, ok: false, message: 'This sign-in link is missing its state.' };
  const found = await deps.db.query<{ id: string; provider: Provider; account_id: string; external_id: string | null; pending_external_id: string | null; created_at: Date }>(
    `select c.id, c.provider, t.account_id, c.external_id, c.pending_external_id, c.created_at from agent.connections c
     join agent.teams t on t.id = c.team_id where c.state_hash = $1`,
    [hashHookId(query.state)],
  );
  const row = found.rows[0];
  if (!row?.pending_external_id) return { accountId: null, provider: null, ok: false, message: 'This sign-in expired. Start again from Connectors.' };
  const answer = (ok: boolean, message: string) => ({ accountId: Number(row.account_id), provider: row.provider, ok, message });
  const { name } = PROVIDERS[row.provider];
  let problem: string | null = null;
  if (Date.now() - row.created_at.getTime() > SIGN_IN_MINUTES * 60_000) problem = 'This sign-in expired. Start again.';
  else if (query.status !== 'success') problem = 'The sign-in was cancelled.';
  else {
    const active = await isActive(deps, row.pending_external_id).catch(() => null);
    if (active === null) problem = `${name} didn't answer. Try again.`;
    else if (!active) problem = "The sign-in didn't finish.";
  }
  if (problem) {
    await deps.db.query(
      `update agent.connections set state_hash = null, pending_external_id = null, error = $2,
         status = case when status = 'connected' then status else 'failed' end where id = $1`,
      [row.id, problem],
    );
    return answer(false, problem);
  }
  await deps.db.query(
    `update agent.connections set status = 'connected', error = null, state_hash = null, external_id = pending_external_id,
       pending_external_id = null, connected_at = now() where id = $1`,
    [row.id],
  );
  if (row.external_id && row.external_id !== row.pending_external_id) {
    await removeAccount(deps, row.external_id).catch(error => console.error('[apps] could not remove a replaced Composio account:', error));
  }
  return answer(true, `${name} is connected.`);
}

export interface TeamConnection {
  provider: Provider;
  url: string;
  token: string;
}

// The team's connected lookup apps with fresh keys, for one turn. An app whose key can't be refreshed is left out, so the
// turn goes on without it. It's marked failed unless the provider is only down.
export async function connectionsForTurn(deps: AppsDeps, teamId: number): Promise<TeamConnection[]> {
  const rows = await deps.db.query<{ provider: string }>("select provider from agent.connections where team_id = $1 and status = 'connected'", [teamId]);
  const result: TeamConnection[] = [];
  for (const { provider } of rows.rows) {
    // Apps read through Composio or with a pasted key are lookups (lookups/), so their keys never reach the brain.
    if (!isProvider(provider) || !usedForLookups(provider) || PROVIDERS[provider].composioAuthConfig || isKeyProvider(provider)) continue;
    const access = await accessFor(deps, teamId, provider).catch(error => {
      console.error(`[apps] ${provider} left out of a turn for team ${teamId}:`, (error as Error).message);
      return null;
    });
    if (!access) continue;
    const url = provider === 'shopify' ? shopifyAdminUrl(access.site!) : mcpUrlFor(provider);
    result.push({ provider, url, token: access.token });
  }
  return result;
}

// A fresh key for one of the team's apps, plus the site it was signed in to. Null when the app isn't connected or its
// sign-in can no longer be refreshed (the connection is marked failed). Throws when the provider is down, so the
// queue retries the job. `lastsMs` is how long the key has to keep working.
export async function accessFor(deps: AppsDeps, teamId: number, provider: Provider, lastsMs = REFRESH_MARGIN_MS): Promise<{ token: string; site: string | null } | null> {
  const found = await deps.db.query<{ id: string; access_token_enc: string; refresh_token_enc: string | null; expires_at: Date | null; site: string | null }>(
    "select id, access_token_enc, refresh_token_enc, expires_at, site from agent.connections where team_id = $1 and provider = $2 and status = 'connected'",
    [teamId, provider],
  );
  const row = found.rows[0];
  if (!row) return null;
  const signInLost = provider === 'shopify' ? SHOPIFY_SIGN_IN_AGAIN : 'The sign-in expired. Connect again.';
  // A Shopify connection from before store sign-ins has no store, so it can't be used.
  if (provider === 'shopify' && !row.site) {
    await markFailed(deps, Number(row.id), signInLost);
    return null;
  }
  const expiring = row.expires_at && row.expires_at.getTime() - Date.now() < lastsMs;
  if (!expiring) return { token: decrypt(row.access_token_enc, deps.encryptionKey), site: row.site };
  if (!row.refresh_token_enc) {
    await markFailed(deps, Number(row.id), signInLost);
    return null;
  }
  try {
    const refreshToken = decrypt(row.refresh_token_enc, deps.encryptionKey);
    const tokens = provider === 'shopify' ? await refreshShopify(deps, row.site!, refreshToken) : await refreshMcp(deps, provider, refreshToken);
    await saveTokens(deps, Number(row.id), tokens, refreshToken);
    return { token: tokens.access_token!, site: row.site };
  } catch (error) {
    if (!(error instanceof AppError) || error instanceof ProviderDownError) throw error;
    // Two jobs can refresh at once. Shopify rotates the refresh token, so the slower one is refused; if the row
    // changed since it was read, the other refresh won and its key is good.
    const winner = await refreshedMeanwhile(deps, row);
    if (winner) return { token: winner, site: row.site };
    await markFailed(deps, Number(row.id), signInLost);
    return null;
  }
}

async function refreshedMeanwhile(
  deps: AppsDeps,
  before: { id: string; refresh_token_enc: string | null; expires_at: Date | null },
): Promise<string | null> {
  const found = await deps.db.query<{ access_token_enc: string; refresh_token_enc: string | null; expires_at: Date | null }>(
    "select access_token_enc, refresh_token_enc, expires_at from agent.connections where id = $1 and status = 'connected'",
    [before.id],
  );
  const now = found.rows[0];
  if (!now) return null;
  const changed = now.refresh_token_enc !== before.refresh_token_enc || now.expires_at?.getTime() !== before.expires_at?.getTime();
  return changed ? decrypt(now.access_token_enc, deps.encryptionKey) : null;
}

async function refreshMcp(deps: AppsDeps, provider: Provider, refreshToken: string): Promise<TokenAnswer> {
  const { resource, server } = await discover(deps, provider);
  const client = await clientFor(deps, provider, server);
  return tokenRequest(deps, server, client, { grant_type: 'refresh_token', refresh_token: refreshToken, resource });
}

// The provider refused a key it gave earlier (during an import), so the team has to connect the app again.
export async function markSignInLost(deps: AppsDeps, teamId: number, provider: Provider, message = 'The sign-in expired. Connect again.'): Promise<void> {
  const found = await deps.db.query<{ id: string }>("select id from agent.connections where team_id = $1 and provider = $2 and status = 'connected'", [
    teamId,
    provider,
  ]);
  for (const row of found.rows) await markFailed(deps, Number(row.id), message);
}

export async function markFailed(deps: AppsDeps, connectionId: number, error: string): Promise<void> {
  await deps.db.query("update agent.connections set status = 'failed', error = $2 where id = $1", [connectionId, error]);
}

export interface ConnectionRow {
  provider: Provider;
  name: string;
  available: boolean;
  // Connected with a pasted key, so there is no sign-in page.
  needs_key: boolean;
  // What it needs is the address of a public page.
  needs_address: boolean;
  status: 'not_connected' | 'pending' | 'connected' | 'failed';
  error: string | null;
  connectedAt: string | null;
  toolCount: number | null;
  // Apps with lookups the team can turn on and off.
  lookups?: Array<{ key: string; enabled: boolean }>;
}

// The lookup apps for the Connectors page, connected or not.
export async function listConnections(deps: AppsDeps, teamId: number): Promise<ConnectionRow[]> {
  const rows = await deps.db.query<{ provider: Provider; status: ConnectionRow['status']; error: string | null; connected_at: Date | null; tool_count: number | null; enabled_lookups: string[] | null }>(
    'select provider, status, error, connected_at, tool_count, enabled_lookups from agent.connections where team_id = $1',
    [teamId],
  );
  const byProvider = new Map(rows.rows.map(row => [row.provider, row]));
  return (Object.keys(PROVIDERS) as Provider[]).filter(usedForLookups).map(provider => {
    const row = byProvider.get(provider);
    return {
      provider,
      name: PROVIDERS[provider].name,
      available: configured(deps, provider),
      needs_key: isKeyProvider(provider),
      needs_address: takesAddress(provider),
      status: row?.status ?? 'not_connected',
      error: row?.error ?? null,
      connectedAt: row?.connected_at?.toISOString() ?? null,
      toolCount: row?.tool_count ?? null,
      ...(provider === 'hubspot' ? { lookups: hubspotSwitches(row?.enabled_lookups ?? null) } : {}),
    };
  });
}

export async function disconnect(deps: AppsDeps, teamId: number, provider: Provider): Promise<boolean> {
  if (PROVIDERS[provider].composioAuthConfig) await removeComposioAccounts(deps, teamId, provider);
  const result = await deps.db.query('delete from agent.connections where team_id = $1 and provider = $2', [teamId, provider]);
  return (result.rowCount ?? 0) > 0;
}

// Composio holds the keys, so they're removed there first. If that fails the app stays connected and the admin can retry.
async function removeComposioAccounts(deps: AppsDeps, teamId: number, provider: Provider): Promise<void> {
  const found = await deps.db.query<{ external_id: string | null; pending_external_id: string | null }>(
    'select external_id, pending_external_id from agent.connections where team_id = $1 and provider = $2',
    [teamId, provider],
  );
  const ids = [found.rows[0]?.external_id, found.rows[0]?.pending_external_id].filter(id => id !== null && id !== undefined);
  try {
    for (const id of ids) await removeAccount(deps, id);
  } catch (error) {
    if (error instanceof ComposioError) throw new AppError(`Couldn't disconnect ${PROVIDERS[provider].name}. Try again.`);
    throw error;
  }
}
