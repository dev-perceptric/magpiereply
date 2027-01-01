import { Hono } from 'hono';
import { z } from 'zod';
import type { Config } from '../config.js';
import { SCOPES, ToolError, type McpCaller, type Scope } from './caller.js';

// People who sign in from their AI app. The Rails app is the OAuth server, so it says whose token this is, on every call.

export const RESOURCE_PATH = '/.well-known/oauth-protected-resource';

const SESSION_TIMEOUT_MS = 8_000;
// One second before Rails stops a request.
const CALL_TIMEOUT_MS = 14_000;
const HTTP_UNAUTHORIZED = 401;
const HTTP_TOO_MANY = 429;
const HTTP_SERVER_ERROR = 500;
// With the " (" and ")" around the app, this keeps a name within the 100 letters others who sign changes get.
const MAX_NAME_PART = 48;
const TRY_AGAIN = "MagpieReply didn't answer as expected. Try again in a moment.";
// For a POST without a clear answer. checkWith is the tool that shows whether it worked.
export const mayHaveWorked = (checkWith: string): string => `This may have worked. Check with ${checkWith} before you try again.`;

export interface OauthDeps {
  // Where Rails answers, the only place a token is ever sent.
  appUrl: string;
  serviceKey: string;
  // The public address of the OAuth server, for the AI app.
  issuer: string;
  resource: string;
  fetchFn?: typeof fetch;
}

const Session = z.object({
  user: z.object({ name: z.string() }),
  client_name: z.string(),
  scopes: z.array(z.string()),
  accounts: z.array(z.object({ id: z.number().int().positive(), name: z.string() })),
});
const Refusal = z.object({ error: z.string().trim().min(1) });

const withoutSlash = (address: string): string => address.replace(/\/+$/, '');

export function oauthFrom(config: Config): OauthDeps | undefined {
  if (config.MCP_OAUTH === 'off') return undefined;
  return {
    appUrl: config.APP_URL,
    // The config refuses to load without it while MCP_OAUTH is on.
    serviceKey: config.INTERNAL_API_KEY!,
    issuer: withoutSlash(config.APP_PUBLIC_URL ?? config.APP_URL),
    resource: `${withoutSlash(config.PUBLIC_URL)}/mcp`,
  };
}

interface AppAnswer {
  status: number;
  // null when it isn't JSON.
  body: unknown;
}

// Answers null when Rails is down or too slow. Logs only the kind of error, because its message can hold a header.
// Build the path from constants and numeric ids only.
async function askApp(
  deps: OauthDeps,
  token: string,
  request: { method: 'GET' | 'POST'; path: string; body?: unknown; timeoutMs: number },
): Promise<AppAnswer | null> {
  const address = new URL(request.path, deps.appUrl);
  if (address.origin !== new URL(deps.appUrl).origin) throw new Error('The path leads to another origin than the app.');
  try {
    const response = await (deps.fetchFn ?? fetch)(address, {
      method: request.method,
      headers: {
        authorization: `Bearer ${deps.serviceKey}`,
        'x-mcp-token': token,
        accept: 'application/json',
        ...(request.body === undefined ? {} : { 'content-type': 'application/json' }),
      },
      body: request.body === undefined ? undefined : JSON.stringify(request.body),
      // A redirect would carry the token to wherever it points.
      redirect: 'manual',
      signal: AbortSignal.timeout(request.timeoutMs),
    });
    const text = await response.text();
    return { status: response.status, body: parseJson(text) };
  } catch (error) {
    console.error(`[mcp] ${request.method} ${request.path} got no answer: ${error instanceof Error ? error.name : 'unknown error'}`);
    return null;
  }
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

const isSuccess = (status: number): boolean => status >= 200 && status < 300;
const refusalIn = (body: unknown): string | undefined => Refusal.safeParse(body).data?.error;
const isScope = (scope: string): scope is Scope => (SCOPES as readonly string[]).includes(scope);

function shorten(name: string): string {
  const letters = Array.from(name);
  return letters.length <= MAX_NAME_PART ? name : `${letters.slice(0, MAX_NAME_PART - 1).join('')}…`;
}

// Whose token this is. null means they have to sign in again, so every problem of our own is 'unavailable' instead.
export async function oauthCaller(deps: OauthDeps, token: string): Promise<McpCaller | 'busy' | 'unavailable' | null> {
  const answer = await askApp(deps, token, { method: 'GET', path: '/internal/mcp/session', timeoutMs: SESSION_TIMEOUT_MS });
  if (!answer) return 'unavailable';
  const { status, body } = answer;
  if (status === HTTP_TOO_MANY) return 'busy';
  const refusal = refusalIn(body);
  if (status === HTTP_UNAUTHORIZED && refusal === 'invalid_token') return null;
  if (status === HTTP_UNAUTHORIZED && refusal === 'invalid_service_key') {
    console.error('[mcp] the app refused our service key: INTERNAL_API_KEY here and MAGPIE_AGENT_KEY there must match');
    return 'unavailable';
  }
  const session = Session.safeParse(body);
  if (!isSuccess(status) || !session.success) {
    console.error(`[mcp] the app answered ${status} to /internal/mcp/session, without a session we can read`);
    return 'unavailable';
  }
  const { user, client_name: clientName, scopes, accounts } = session.data;
  return {
    kind: 'oauth',
    name: `${shorten(user.name)} (${shorten(clientName)})`,
    scopes: scopes.filter(isScope),
    accounts,
    token,
  };
}

// Calls Rails as the person who signed in. Rails explains a refusal as { error: 'A sentence.' }, which the person gets to
// see. ifUnclear is what they see after a POST without a clear answer, so nothing is made twice. The caller checks the shape of T.
export async function callApp<T>(deps: OauthDeps, caller: McpCaller, path: string, post?: { body: unknown; ifUnclear: string }): Promise<T> {
  if (caller.token === null) throw new Error('callApp needs someone who signed in');
  const method = post ? 'POST' : 'GET';
  const answer = await askApp(deps, caller.token, { method, path, body: post?.body, timeoutMs: CALL_TIMEOUT_MS });
  const unclear = post ? post.ifUnclear : TRY_AGAIN;
  if (!answer) throw new ToolError(unclear);
  if (isSuccess(answer.status) && answer.body !== null) return answer.body as T;
  // A 401 holds a code for us. The next call finds out whether the person has to sign in again.
  const isForPerson = answer.status >= 400 && answer.status < HTTP_SERVER_ERROR && answer.status !== HTTP_UNAUTHORIZED;
  const refusal = refusalIn(answer.body);
  if (isForPerson && refusal) throw new ToolError(refusal);
  console.error(`[mcp] ${method} ${path} answered ${answer.status}`);
  throw new ToolError(isSuccess(answer.status) || answer.status >= HTTP_SERVER_ERROR ? unclear : TRY_AGAIN);
}

// What a 401 says, so the AI app can find the sign-in.
export const signInPointer = (deps: OauthDeps): string =>
  `Bearer resource_metadata="${new URL(`${RESOURCE_PATH}/mcp`, deps.resource)}", scope="${SCOPES.join(' ')}"`;

// Tells an AI app where people sign in. Apps look for it with and without the path of the MCP server.
export function resourceRoutes(deps: OauthDeps): Hono {
  const resource = new Hono();
  resource.on('GET', ['/', '/mcp'], c =>
    c.json({
      resource: deps.resource,
      authorization_servers: [deps.issuer],
      scopes_supported: SCOPES,
      bearer_methods_supported: ['header'],
    }),
  );
  return resource;
}
