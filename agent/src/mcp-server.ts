import { Hono, type Context } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { z } from 'zod';
import { aiUsage } from './drafting/limits.js';
import { MCP_KEY_PREFIX, teamForMcpKey, type McpAccess } from './drafting/mcp-keys.js';
import { aiTrainFor, listSets, SET_FULL } from './drafting/store.js';
import { suggest, Suggestions } from './drafting/suggest.js';
import { ACCOUNT_TOOLS } from './mcp/account-tools.js';
import { ToolError, type McpCaller, type Scope } from './mcp/caller.js';
import { oauthCaller, signInPointer } from './mcp/oauth.js';
import { clientAddress, createTokenGate, type TokenGate } from './mcp/token-gate.js';
import { accountTool, type McpServerDeps, type Tool } from './mcp/tool.js';
import { findTeam } from './repo.js';
import { monthSpend } from './trust.js';

// The MCP server a team's own AI apps connect to: Streamable HTTP with plain JSON answers and no sessions, signed in
// with a team key or by a person (src/mcp/oauth.ts). It reads a team's setup and proposes changes, and a person who allowed it
// can make accounts, add websites and add chat widgets. Nothing here keeps, drops, publishes or rolls back. src/mcp.ts is the client side of the same transport.

const PROTOCOL_VERSION = '2025-06-18';
const SERVER_INFO = { name: 'MagpieReply', version: '1' };
const MAX_BODY_BYTES = 1024 * 1024;
const COST_DECIMALS = 5;
const CAP_DECIMALS = 2;

const HTTP_ACCEPTED = 202;
const HTTP_BAD_REQUEST = 400;
const HTTP_UNAUTHORIZED = 401;
const HTTP_NOT_ALLOWED = 405;
const HTTP_TOO_LARGE = 413;
const HTTP_TOO_MANY = 429;
const HTTP_UNAVAILABLE = 503;
const RETRY_AFTER_SECONDS = '60';
const UNAVAILABLE_RETRY_SECONDS = '10';

// The characters RFC 6750 allows in a token, so what we pass on to Rails always fits in a header.
const BEARER = /^Bearer ([\w.~+/-]+=*)$/i;

const PARSE_ERROR = -32700;
const INVALID_REQUEST = -32600;
const METHOD_NOT_FOUND = -32601;
const INVALID_PARAMS = -32602;

const TOOLS: Record<string, Tool> = {
  get_train: accountTool({
    description: "Read the team's setup: policies, observations, saved replies, glossary, escalation lines, procedures, tone and test questions.",
    scope: 'magpie:read',
    input: z.object({ state: z.enum(['draft', 'live']).default('draft').describe('draft is what the team is working on. live is what customers get.') }),
    run: (deps, { teamId }, { state }) => aiTrainFor(deps.db, teamId, state),
  }),
  propose_changes: accountTool({
    description: 'Suggest changes to the setup. They wait on a review page until a person keeps or drops each one, and nothing goes live until a person publishes.',
    scope: 'magpie:suggest',
    input: Suggestions,
    run: async (deps, { caller, account, teamId }, input) => {
      const made = await suggest(deps.db, teamId, input, caller.name);
      if (made === 'full') throw new ToolError(SET_FULL);
      const review = new URL(`/app/accounts/${account.id}/ai-agent/review/${made.setId}`, deps.publicAppUrl);
      return { set_id: made.setId, saved: made.saved, dropped: made.dropped, review_url: review.toString() };
    },
  }),
  list_change_sets: accountTool({
    description: 'List the 20 newest sets of suggested changes, with how many were kept, dropped or still wait.',
    scope: 'magpie:read',
    input: z.object({}),
    run: async (deps, { teamId }) => ({ sets: await listSets(deps.db, teamId) }),
  }),
  get_spend: accountTool({
    description: "Read what the team's AI agent spent this month in US dollars, its monthly limit, and how many AI drafting requests are used.",
    scope: 'magpie:read',
    input: z.object({}),
    run: async (deps, { teamId }) => {
      const [spent, usage, team] = await Promise.all([
        monthSpend(deps.db, teamId),
        aiUsage(deps.db, teamId),
        findTeam(deps.db, teamId),
      ]);
      const { resets_on: _resetsOn, ...drafting } = usage;
      const cap = team!.monthlyCapUsd;
      return {
        month: { cost_usd: spent.toFixed(COST_DECIMALS), cap_usd: cap.toFixed(CAP_DECIMALS), cap_reached: spent >= cap },
        drafting,
      };
    },
  }),
  ...ACCOUNT_TOOLS,
};

const KEY_SCOPES: Record<McpAccess, Scope[]> = { read: ['magpie:read'], suggest: ['magpie:read', 'magpie:suggest'] };

// A key works in its own account and is counted here. Everything else has to be the token of someone who signed in,
// which Rails counts once the gate lets it through.
async function findCaller(deps: McpServerDeps, gate: TokenGate, token: string, address: string): Promise<McpCaller | 'busy' | 'unavailable' | null> {
  const { oauth } = deps;
  if (!token.startsWith(MCP_KEY_PREFIX)) return oauth ? gate.check(token, address, () => oauthCaller(oauth, token)) : null;
  const owner = await teamForMcpKey(deps.db, token);
  if (!owner || owner === 'busy') return owner;
  const { accountId, accountName, keyName, access } = owner;
  return { kind: 'key', name: keyName, scopes: KEY_SCOPES[access], accounts: [{ id: accountId, name: accountName }], token: null };
}

// A caller never sees the tools they can't use.
const mayUse = (caller: McpCaller, chosen: Tool): boolean => caller.scopes.includes(chosen.scope);

const toolList = (caller: McpCaller) => Object.entries(TOOLS).filter(([, chosen]) => mayUse(caller, chosen)).map(([name, { description, scope, input }]) => ({
  name,
  description,
  // io: input, so a field with a default is optional for the caller.
  inputSchema: z.toJSONSchema(input, { io: 'input' }),
  annotations: { readOnlyHint: scope === 'magpie:read', destructiveHint: false },
}));

const text = (content: string) => [{ type: 'text', text: content }];
const toolError = (message: string) => ({ isError: true, content: text(message) });

async function runTool(deps: McpServerDeps, caller: McpCaller, chosen: Tool, args: unknown) {
  const input = chosen.input.safeParse(args ?? {});
  if (!input.success) return toolError(z.prettifyError(input.error));
  try {
    const result = await chosen.run(deps, caller, input.data);
    return { content: text(JSON.stringify(result)), structuredContent: result };
  } catch (error) {
    if (error instanceof ToolError) return toolError(error.message);
    console.error('[mcp] tool failed', error);
    return toolError('Something went wrong. Try again in a moment.');
  }
}

const Message = z.object({
  jsonrpc: z.literal('2.0'),
  id: z.union([z.string(), z.number()]).optional(),
  method: z.string(),
  params: z.record(z.string(), z.unknown()).optional(),
});

export function mcpServerRoutes(deps: McpServerDeps): Hono {
  const mcp = new Hono();
  const gate = createTokenGate();

  const refuse = (c: Context, code: number, message: string, id: string | number | null = null, status: 200 | 400 = 200) =>
    c.json({ jsonrpc: '2.0', id, error: { code, message } }, status);

  // What a team set up is private, so nothing on the way keeps a copy, and browsers only come back over HTTPS.
  mcp.use('*', async (c, next) => {
    await next();
    c.header('cache-control', 'no-store');
    c.header('strict-transport-security', 'max-age=31536000');
  });

  mcp.post('/', bodyLimit({ maxSize: MAX_BODY_BYTES, onError: c => c.json({ error: 'too large' }, HTTP_TOO_LARGE) }), async c => {
    const token = BEARER.exec(c.req.header('authorization') ?? '')?.[1];
    const caller = token ? await findCaller(deps, gate, token, clientAddress(c)) : null;
    if (!caller) return c.json({ error: 'unauthorized' }, HTTP_UNAUTHORIZED, { 'www-authenticate': deps.oauth ? signInPointer(deps.oauth) : 'Bearer' });
    if (caller === 'unavailable') return c.json({ error: 'unavailable' }, HTTP_UNAVAILABLE, { 'retry-after': UNAVAILABLE_RETRY_SECONDS });
    if (caller === 'busy') return c.json({ error: 'too many requests' }, HTTP_TOO_MANY, { 'retry-after': RETRY_AFTER_SECONDS });

    let body: unknown;
    try {
      body = await c.req.json();
    } catch {
      return refuse(c, PARSE_ERROR, 'The body is not JSON.', null, HTTP_BAD_REQUEST);
    }
    const parsed = Message.safeParse(body);
    if (!parsed.success) return refuse(c, INVALID_REQUEST, 'Send one JSON-RPC 2.0 message.', null, HTTP_BAD_REQUEST);
    const { id, method, params } = parsed.data;
    // A message without an id is a notice, such as notifications/initialized: nothing to answer.
    if (id === undefined) return c.body(null, HTTP_ACCEPTED);

    const answer = (result: unknown) => c.json({ jsonrpc: '2.0', id, result });
    if (method === 'initialize') return answer({ protocolVersion: PROTOCOL_VERSION, capabilities: { tools: {} }, serverInfo: SERVER_INFO });
    if (method === 'ping') return answer({});
    if (method === 'tools/list') return answer({ tools: toolList(caller) });
    if (method === 'tools/call') {
      const name = String(params?.name ?? '');
      if (!Object.hasOwn(TOOLS, name) || !mayUse(caller, TOOLS[name]!)) return refuse(c, INVALID_PARAMS, `Unknown tool: ${name}`, id);
      return answer(await runTool(deps, caller, TOOLS[name]!, params?.arguments));
    }
    return refuse(c, METHOD_NOT_FOUND, `Unknown method: ${method}`, id);
  });

  // No event stream and no sessions, so there's nothing to open or close.
  mcp.on(['GET', 'DELETE'], '/', c => c.body(null, HTTP_NOT_ALLOWED, { allow: 'POST' }));

  return mcp;
}
