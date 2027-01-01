import { Hono, type Context } from 'hono';
import { bodyLimit } from 'hono/body-limit';
import { z } from 'zod';
import type { Db } from './db.js';
import { aiUsage } from './drafting/limits.js';
import { teamForMcpKey, type McpCaller } from './drafting/mcp-keys.js';
import { aiTrainFor, createSet, finishSet, listSets, saveProposals, SET_FULL } from './drafting/store.js';
import { AI_SECTIONS, CHANGE_OPS, type ChangeSource } from './drafting/types.js';
import { findTeam } from './repo.js';
import { monthSpend } from './trust.js';

// The MCP server a team's own AI apps connect to: Streamable HTTP with plain JSON answers and no sessions, signed in
// with a team key. It reads the team's setup and proposes changes. Nothing here keeps, drops, publishes or rolls back.
// src/mcp.ts is the client side of the same transport.

const PROTOCOL_VERSION = '2025-06-18';
const SERVER_INFO = { name: 'MagpieReply', version: '1' };
const MAX_BODY_BYTES = 1024 * 1024;
const MAX_NOTE = 300;
const MAX_PROPOSALS = 50;
const MAX_REASON = 1000;
const COST_DECIMALS = 5;
const CAP_DECIMALS = 2;

const HTTP_ACCEPTED = 202;
const HTTP_BAD_REQUEST = 400;
const HTTP_UNAUTHORIZED = 401;
const HTTP_NOT_ALLOWED = 405;
const HTTP_TOO_LARGE = 413;
const HTTP_TOO_MANY = 429;
const RETRY_AFTER_SECONDS = '60';

const PARSE_ERROR = -32700;
const INVALID_REQUEST = -32600;
const METHOD_NOT_FOUND = -32601;
const INVALID_PARAMS = -32602;

export interface McpServerDeps {
  db: Db;
  publicAppUrl: string;
}

// A sentence the caller can act on, sent as a tool error.
class ToolError extends Error {}

interface Tool<Input extends z.ZodType = z.ZodType> {
  description: string;
  readOnly: boolean;
  input: Input;
  run: (deps: McpServerDeps, caller: McpCaller, input: z.output<Input>) => Promise<Record<string, unknown>>;
}
// Ties each tool's run to its own input schema, then forgets the type so the tools fit in one list.
const tool = <Input extends z.ZodType>(definition: Tool<Input>): Tool => definition as unknown as Tool;

const ProposalInput = z.object({
  section: z.enum(AI_SECTIONS).describe('The part of the setup this changes. Read get_train for what each one holds.'),
  op: z.enum(CHANGE_OPS).describe('basics and agent only take update. tests only takes add.'),
  item_id: z.string().nullable().default(null).describe('The id of the item to update or remove, from get_train. Leave it out for adds, basics and agent.'),
  value: z
    .unknown()
    .optional()
    .describe('For add, the new item with the same fields as its neighbors in get_train, without an id. For update, only the fields that change.'),
  reason: z.string().max(MAX_REASON).default('').describe('One sentence on why, shown to the person who reviews it.'),
  conflicts_with: z.array(z.string()).max(MAX_PROPOSALS).default([]).describe('Ids of existing items this may clash with.'),
});

const TOOLS: Record<string, Tool> = {
  get_train: tool({
    description: "Read the team's setup: policies, observations, saved replies, glossary, escalation lines, procedures, tone and test questions.",
    readOnly: true,
    input: z.object({ state: z.enum(['draft', 'live']).default('draft').describe('draft is what the team is working on. live is what customers get.') }),
    run: (deps, caller, { state }) => aiTrainFor(deps.db, caller.teamId, state),
  }),
  propose_changes: tool({
    description: 'Suggest changes to the setup. They wait on a review page until a person keeps or drops each one, and nothing goes live until a person publishes.',
    readOnly: false,
    input: z.object({
      note: z.string().trim().min(1).max(MAX_NOTE).describe('What these changes are for, in a sentence.'),
      changes: z.array(ProposalInput).min(1).max(MAX_PROPOSALS),
    }),
    run: async (deps, caller, { note, changes }) => {
      const setId = await createSet(deps.db, caller.teamId, { origin: 'mcp', request: note, by: caller.keyName });
      if (typeof setId === 'string') throw new ToolError(SET_FULL);
      const source: ChangeSource = { kind: 'request', title: note, url: null, conversation_id: null, turn_id: null };
      try {
        const proposals = changes.map(change => ({ ...change, value: change.value ?? null, sources: [source] }));
        const { saved, dropped } = await saveProposals(deps.db, caller.teamId, setId, 'mcp', proposals);
        await finishSet(deps.db, setId, { status: 'ready', dropped });
        const review = new URL(`/app/accounts/${caller.accountId}/ai-agent/review/${setId}`, deps.publicAppUrl);
        return { set_id: setId, saved, dropped, review_url: review.toString() };
      } catch (error) {
        await finishSet(deps.db, setId, { status: 'failed', error: "These changes couldn't be saved." });
        throw error;
      }
    },
  }),
  list_change_sets: tool({
    description: 'List the 20 newest sets of suggested changes, with how many were kept, dropped or still wait.',
    readOnly: true,
    input: z.object({}),
    run: async (deps, caller) => ({ sets: await listSets(deps.db, caller.teamId) }),
  }),
  get_spend: tool({
    description: "Read what the team's AI agent spent this month in US dollars, its monthly limit, and how many AI drafting requests are used.",
    readOnly: true,
    input: z.object({}),
    run: async (deps, caller) => {
      const [spent, usage, team] = await Promise.all([
        monthSpend(deps.db, caller.teamId),
        aiUsage(deps.db, caller.teamId),
        findTeam(deps.db, caller.teamId),
      ]);
      const { resets_on: _resetsOn, ...drafting } = usage;
      const cap = team!.monthlyCapUsd;
      return {
        month: { cost_usd: spent.toFixed(COST_DECIMALS), cap_usd: cap.toFixed(CAP_DECIMALS), cap_reached: spent >= cap },
        drafting,
      };
    },
  }),
};

// A read-only key never sees the tools that leave changes behind.
const mayUse = (caller: McpCaller, chosen: Tool): boolean => chosen.readOnly || caller.access === 'suggest';

const toolList = (caller: McpCaller) => Object.entries(TOOLS).filter(([, chosen]) => mayUse(caller, chosen)).map(([name, { description, readOnly, input }]) => ({
  name,
  description,
  // io: input, so a field with a default is optional for the caller.
  inputSchema: z.toJSONSchema(input, { io: 'input' }),
  annotations: { readOnlyHint: readOnly, destructiveHint: false },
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

  const refuse = (c: Context, code: number, message: string, id: string | number | null = null, status: 200 | 400 = 200) =>
    c.json({ jsonrpc: '2.0', id, error: { code, message } }, status);

  // What a team set up is private, so nothing on the way keeps a copy, and browsers only come back over HTTPS.
  mcp.use('*', async (c, next) => {
    await next();
    c.header('cache-control', 'no-store');
    c.header('strict-transport-security', 'max-age=31536000');
  });

  mcp.post('/', bodyLimit({ maxSize: MAX_BODY_BYTES, onError: c => c.json({ error: 'too large' }, HTTP_TOO_LARGE) }), async c => {
    const secret = /^Bearer (\S+)$/i.exec(c.req.header('authorization') ?? '')?.[1];
    const caller = secret ? await teamForMcpKey(deps.db, secret) : null;
    if (!caller) return c.json({ error: 'unauthorized' }, HTTP_UNAUTHORIZED, { 'www-authenticate': 'Bearer' });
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
