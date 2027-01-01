import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadConfig } from '../src/config.js';
import type { Db } from '../src/db.js';
import { createMcpKey, MCP_CALLS_PER_MINUTE } from '../src/drafting/mcp-keys.js';
import { getSet } from '../src/drafting/store.js';
import { createHttpApp } from '../src/http.js';
import { callTool, listTools } from '../src/mcp.js';
import { ToolError, type McpCaller } from '../src/mcp/caller.js';
import { callApp, oauthCaller, oauthFrom, type OauthDeps } from '../src/mcp/oauth.js';
import { createTokenGate, FAILED_TOKENS_PER_MINUTE, MAX_REMEMBERED } from '../src/mcp/token-gate.js';
import { addFile, addWebsite } from '../src/sources.js';
import { createTestTeam, ENCRYPTION_KEY, freshDb } from './helpers.js';

const MCP_URL = 'https://agent.example.com/mcp';
const DOCUMENT = '/.well-known/oauth-protected-resource';
const SCOPES = ['magpie:read', 'magpie:suggest', 'magpie:manage'];
const SIGN_IN = `Bearer resource_metadata="https://agent.example.com${DOCUMENT}/mcp", scope="magpie:read magpie:suggest magpie:manage"`;
const TOKEN = 'oauth-token-of-ada';
const SERVICE_KEY = 'service-key-that-is-at-least-32-chars';
const ACME = { id: 4, name: 'Acme' };
const CAPY = { id: 5, name: 'Capybaroar' };
const CHANGES = {
  note: 'Shipping rules',
  changes: [{ section: 'guidance', op: 'add', value: { category: 'other', title: 'Shipping', text: 'We ship in 2 days.' }, reason: 'From our wiki.' }],
};
const TRY_AGAIN = "MagpieReply didn't answer as expected. Try again in a moment.";
const MAY_HAVE_WORKED = 'This may have worked. Check with list_things before you try again.';

const session = (changes: object = {}) => ({ user: { id: 1, name: 'Ada' }, client_name: 'Claude Code', scopes: SCOPES, accounts: [ACME], ...changes });

let db: Db;
let logged: ReturnType<typeof vi.spyOn>;
// What Rails answers next, and what it was asked.
let rails: () => Response | Promise<Response>;
let asked: { url: string; init: RequestInit }[];

const railsFetch = (async (url: string | URL, init: RequestInit = {}) => {
  asked.push({ url: url.toString(), init });
  return rails();
}) as typeof fetch;
const oauth: OauthDeps = {
  appUrl: 'https://app.internal.example.com',
  serviceKey: SERVICE_KEY,
  issuer: 'https://app.example.com',
  resource: MCP_URL,
  fetchFn: railsFetch,
};

const appWith = (signIn?: OauthDeps) =>
  createHttpApp({
    db,
    encryptionKey: ENCRYPTION_KEY,
    enqueueTurn: async () => true,
    healthCheck: async () => undefined,
    mcp: { publicAppUrl: 'https://app.example.com', oauth: signIn },
  });
const app = () => appWith(oauth);
const fetchFn = ((url: string, init?: RequestInit) => app().request(new URL(url).pathname, init)) as typeof fetch;
const call = (name: string, args: Record<string, unknown> = {}, token = TOKEN) => callTool(MCP_URL, token, name, args, fetchFn) as Promise<any>;
const post = (method: string, params?: object, token = TOKEN) =>
  app().request('/mcp', { method: 'POST', headers: { authorization: `Bearer ${token}` }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) });
const ping = () => post('ping');
const toolText = async (name: string, args: object = {}, token = TOKEN) => {
  const { result } = (await (await post('tools/call', { name, arguments: args }, token)).json()) as any;
  return result.isError ? (result.content[0].text as string) : null;
};
const setCount = async () => (await db.query('select 1 from agent.change_sets')).rowCount;

async function newKey(teamId: number): Promise<string> {
  const created = await createMcpKey(db, teamId, { name: 'Laptop', by: 'Ada' });
  if (created === 'full') throw new Error('no room for a key');
  return created.secret;
}

beforeEach(async () => {
  await db?.end();
  db = await freshDb();
  rails = () => Response.json(session());
  asked = [];
  logged = vi.spyOn(console, 'error').mockImplementation(() => undefined);
});
afterEach(() => {
  const output = JSON.stringify(logged.mock.calls.map((args: unknown[]) => args.map(String)));
  vi.restoreAllMocks();
  expect(output).not.toContain(TOKEN);
  expect(output).not.toContain(SERVICE_KEY);
});
afterAll(async () => db.end());

describe('signing in over OAuth', () => {
  it('points to the sign-in', async () => {
    const response = await app().request('/mcp', { method: 'POST', body: '{}' });

    expect(response.status).toBe(401);
    expect(response.headers.get('www-authenticate')).toBe(SIGN_IN);
    expect(asked).toEqual([]);
  });

  it('describes the resource', async () => {
    for (const path of [DOCUMENT, `${DOCUMENT}/mcp`]) {
      const response = await app().request(path);

      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({
        resource: MCP_URL,
        authorization_servers: ['https://app.example.com'],
        scopes_supported: SCOPES,
        bearer_methods_supported: ['header'],
      });
    }
  });

  it('keeps the plain 401 and has no documents while OAuth is off', async () => {
    const response = await appWith().request('/mcp', { method: 'POST', headers: { authorization: `Bearer ${TOKEN}` }, body: '{}' });

    expect(response.status).toBe(401);
    expect(response.headers.get('www-authenticate')).toBe('Bearer');
    expect((await appWith().request(DOCUMENT)).status).toBe(404);
    expect((await appWith().request(`${DOCUMENT}/mcp`)).status).toBe(404);
    expect(asked).toEqual([]);
  });

  it('asks Rails on every call, with the service key and the token in separate headers', async () => {
    expect((await ping()).status).toBe(200);
    rails = () => Response.json({ error: 'invalid_token' }, { status: 401 });
    expect((await ping()).status).toBe(401);

    expect(asked).toHaveLength(2);
    expect(asked[0]!.url).toBe('https://app.internal.example.com/internal/mcp/session');
    expect(asked[0]!.init.method).toBe('GET');
    expect(new Headers(asked[0]!.init.headers).get('authorization')).toBe(`Bearer ${SERVICE_KEY}`);
    expect(new Headers(asked[0]!.init.headers).get('x-mcp-token')).toBe(TOKEN);
  });

  it('never asks Rails about a key, good or bad', async () => {
    const { teamId } = await createTestTeam(db, { accountId: ACME.id });

    expect((await post('ping', undefined, await newKey(teamId))).status).toBe(200);
    expect((await post('ping', undefined, 'mr_mcp_wrong')).status).toBe(401);
    expect(asked).toEqual([]);
  });

  it("refuses a token that can't be one without asking Rails", async () => {
    expect((await post('ping', undefined, 'not$a%token')).status).toBe(401);
    expect(asked).toEqual([]);
  });

  it('sends the person back to the sign-in when their token ended', async () => {
    rails = () => Response.json({ error: 'invalid_token' }, { status: 401 });
    const response = await ping();

    expect(response.status).toBe(401);
    expect(response.headers.get('www-authenticate')).toBe(SIGN_IN);
    expect(logged).not.toHaveBeenCalled();
  });

  it.each<[string, () => Response | Promise<Response>]>([
    ['our service key is wrong', () => Response.json({ error: 'invalid_service_key' }, { status: 401 })],
    ['a 401 says nothing we know', () => new Response('nope', { status: 401 })],
    ['OAuth is off in Rails', () => Response.json({ error: 'not found' }, { status: 404 })],
    ['Rails fails', () => new Response('<h1>Oops</h1>', { status: 500 })],
    ['Rails redirects', () => new Response(null, { status: 302, headers: { location: 'https://elsewhere.example.com' } })],
    ['the answer is not JSON', () => new Response('<h1>Hello</h1>')],
    ['the answer has another shape', () => Response.json({ user: null })],
    ['Rails is down', () => Promise.reject(new TypeError(`fetch failed with ${TOKEN}`))],
  ])('keeps the sign-in when %s', async (_case, answer) => {
    rails = answer;
    const response = await ping();

    expect(response.status).toBe(503);
    expect(response.headers.get('retry-after')).toMatch(/^\d+$/);
    expect(response.headers.get('www-authenticate')).toBeNull();
    expect(logged).toHaveBeenCalled();
  });

  it('gives up after 8 seconds on a session and 14 on a call', async () => {
    const waits: number[] = [];
    vi.spyOn(AbortSignal, 'timeout').mockImplementation(ms => {
      waits.push(ms);
      return AbortSignal.abort(new DOMException('took too long', 'TimeoutError'));
    });
    const slow = { ...oauth, fetchFn: (async (_url, init) => Promise.reject(init!.signal!.reason)) as typeof fetch };

    expect(await oauthCaller(slow, TOKEN)).toBe('unavailable');
    await expect(callApp(slow, caller(), '/internal/mcp/session')).rejects.toThrow(new ToolError(TRY_AGAIN));
    expect(waits).toEqual([8000, 14_000]);
  });

  it('passes on that Rails is busy', async () => {
    rails = () => new Response('Retry later\n', { status: 429 });
    const response = await ping();

    expect(response.status).toBe(429);
    expect(response.headers.get('retry-after')).toBe('60');
  });

  it("leaves the limit to Rails, so a key's limit doesn't apply", async () => {
    const answers = await Promise.all(Array.from({ length: MCP_CALLS_PER_MINUTE + 5 }, ping));

    expect(answers.every(answer => answer.status === 200)).toBe(true);
  });

  it('ignores a scope it does not know', async () => {
    rails = () => Response.json(session({ scopes: ['magpie:read', 'magpie:publish'] }));

    expect(await oauthCaller(oauth, TOKEN)).toEqual({ kind: 'oauth', name: 'Ada (Claude Code)', scopes: ['magpie:read'], accounts: [ACME], token: TOKEN });
  });

  it('shortens long names to 100 letters and keeps the app in sight', async () => {
    rails = () => Response.json(session({ user: { id: 1, name: '🦜'.repeat(200) }, client_name: 'C'.repeat(200) }));
    const { name } = (await oauthCaller(oauth, TOKEN)) as McpCaller;

    expect(Array.from(name).length).toBeLessThanOrEqual(100);
    expect(name).toMatch(/^(🦜)+… \(C+…\)$/u);
  });

  it("doesn't follow a redirect, so the token stays with Rails", async () => {
    const paths: string[] = [];
    const server = createServer((request, response) => {
      paths.push(request.url!);
      response.writeHead(307, { location: '/elsewhere' }).end();
    });
    await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
    const real = { ...oauth, appUrl: `http://127.0.0.1:${(server.address() as AddressInfo).port}`, fetchFn: undefined };

    try {
      expect(await oauthCaller(real, TOKEN)).toBe('unavailable');
      await expect(callApp(real, caller(), '/internal/mcp/accounts', newThing)).rejects.toThrow(ToolError);
      expect(paths).toEqual(['/internal/mcp/session', '/internal/mcp/accounts']);
    } finally {
      await new Promise(resolve => server.close(resolve));
    }
  });
});

describe('strangers who send made-up tokens', () => {
  const STRANGER = '203.0.113.7';
  const MINUTE = 60_000;
  let server: ReturnType<typeof app>;
  let good: Set<string>;

  // The proxy adds the address it saw at the end. What comes before it is whatever the sender wrote.
  const from = (address: string, token: string) =>
    server.request('/mcp', {
      method: 'POST',
      headers: { authorization: `Bearer ${token}`, 'x-forwarded-for': address },
      body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'ping' }),
    });
  const flood = async (calls: number, address: (call: number) => string = () => STRANGER) => {
    const answers = await Promise.all(Array.from({ length: calls }, (_, call) => from(address(call), `made-up-${call}`)));
    return answers.map(answer => answer.status);
  };
  const count = (statuses: number[], status: number) => statuses.filter(found => found === status).length;

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    server = app();
    good = new Set([TOKEN]);
    rails = () => {
      const token = new Headers(asked.at(-1)!.init.headers).get('x-mcp-token')!;
      return good.has(token) ? Response.json(session()) : Response.json({ error: 'invalid_token' }, { status: 401 });
    };
  });
  afterEach(() => vi.useRealTimers());

  it('stops asking Rails once an address sent too many, even all at once', async () => {
    const statuses = await flood(200);

    expect(count(statuses, 401)).toBe(FAILED_TOKENS_PER_MINUTE);
    expect(count(statuses, 429)).toBe(200 - FAILED_TOKENS_PER_MINUTE);
    expect(asked).toHaveLength(FAILED_TOKENS_PER_MINUTE);
    const refused = await from(STRANGER, 'one-more');
    expect(refused.status).toBe(429);
    expect(refused.headers.get('retry-after')).toBe('60');
  });

  it('keeps a connection that worked going from the same address, and asks Rails about it each time', async () => {
    expect((await from(STRANGER, TOKEN)).status).toBe(200);
    await flood(200);
    asked = [];

    expect((await from(STRANGER, TOKEN)).status).toBe(200);
    expect((await from(STRANGER, TOKEN)).status).toBe(200);
    expect(asked).toHaveLength(2);
    good.clear();
    expect((await from(STRANGER, TOKEN)).status).toBe(401);
  });

  it('never counts good calls', async () => {
    const people = Array.from({ length: FAILED_TOKENS_PER_MINUTE * 3 }, (_, person) => `person-${person}`);
    people.forEach(person => good.add(person));

    for (const person of people) expect((await from(STRANGER, person)).status).toBe(200);
  });

  it("doesn't count a connection that ended, or trouble on our side", async () => {
    const people = Array.from({ length: FAILED_TOKENS_PER_MINUTE * 2 }, (_, person) => `person-${person}`);
    people.forEach(person => good.add(person));
    for (const person of people) await from(STRANGER, person);
    good = new Set([TOKEN]);
    for (const person of people) expect((await from(STRANGER, person)).status).toBe(401);

    const answer = rails;
    for (const status of [429, 500]) {
      rails = () => new Response(null, { status });
      await flood(FAILED_TOKENS_PER_MINUTE);
    }
    rails = answer;
    expect((await from(STRANGER, TOKEN)).status).toBe(200);
  });

  it('lets an address try again after a minute', async () => {
    await flood(200);
    expect((await from(STRANGER, TOKEN)).status).toBe(429);

    vi.setSystemTime(Date.now() + MINUTE);
    expect((await from(STRANGER, TOKEN)).status).toBe(200);
  });

  it('asks Rails once about a token it refused, for a minute', async () => {
    for (let call = 0; call < FAILED_TOKENS_PER_MINUTE * 2; call++) expect((await from(STRANGER, 'ended')).status).toBe(401);
    expect(asked).toHaveLength(1);

    vi.setSystemTime(Date.now() + MINUTE);
    good.add('ended');
    expect((await from(STRANGER, 'ended')).status).toBe(200);
  });

  it('counts by the address the proxy saw, not one the sender wrote', async () => {
    expect(count(await flood(200, call => `198.51.100.${call}, ${STRANGER}`), 429)).toBe(200 - FAILED_TOKENS_PER_MINUTE);
    expect((await from('198.51.100.1', TOKEN)).status).toBe(200);
  });

  it('counts an IPv6 network as one address', async () => {
    expect(count(await flood(200, call => `2001:db8::${call.toString(16)}:1`), 429)).toBe(200 - FAILED_TOKENS_PER_MINUTE);
    expect((await from('2001:db8:0:1::1', TOKEN)).status).toBe(200);
  });

  it('remembers only so many tokens and addresses', async () => {
    const gate = createTokenGate();
    const caller: McpCaller = { kind: 'oauth', name: 'Ada', scopes: [], accounts: [], token: TOKEN };
    const works = async () => caller;
    const fails = async () => null;
    const fill = async (address: string) => {
      for (let call = 0; call < FAILED_TOKENS_PER_MINUTE; call++) await gate.check(`${address}-${call}`, address, fails);
    };
    await fill('first');
    expect(await gate.check('new', 'first', works)).toBe('busy');

    await gate.check('oldest', 'office', works);
    for (let call = 0; call < MAX_REMEMBERED; call++) {
      await gate.check(`good-${call}`, 'office', works);
      await gate.check(`bad-${call}`, `address-${call}`, fails);
    }

    // The first address and its refused tokens made room for newer ones.
    expect(await gate.check('new', 'first', works)).toBe(caller);
    expect(await gate.check('first-0', 'first', works)).toBe(caller);
    // So did the oldest token that worked, which now counts as an unknown one.
    await fill('office');
    expect(await gate.check('oldest', 'office', works)).toBe('busy');
    expect(await gate.check(`good-${MAX_REMEMBERED - 1}`, 'office', works)).toBe(caller);
  });
});

describe('working across accounts', () => {
  it('lists accounts, connected or not', async () => {
    const { teamId } = await createTestTeam(db, { accountId: ACME.id });
    await db.query("update agent.teams set mode = 'auto' where id = $1", [teamId]);
    rails = () => Response.json(session({ accounts: [ACME, CAPY] }));

    expect(await call('list_accounts')).toEqual({
      accounts: [
        { ...ACME, connected: true, mode: 'auto' },
        { ...CAPY, connected: false, mode: null },
      ],
    });
  });

  it('lists nothing for a person without accounts, and other tools say so', async () => {
    rails = () => Response.json(session({ accounts: [] }));

    expect(await call('list_accounts')).toEqual({ accounts: [] });
    expect(await toolText('get_train')).toBe("You don't manage any accounts yet.");
  });

  it('needs to know which account', async () => {
    await createTestTeam(db, { accountId: ACME.id });
    rails = () => Response.json(session({ accounts: [ACME, CAPY] }));
    const message = await toolText('propose_changes', CHANGES);

    expect(message).toMatch(/^Choose an account with account_id\./);
    for (const part of ['4', 'Acme', '5', 'Capybaroar']) expect(message).toContain(part);
    expect(await setCount()).toBe(0);
  });

  it('works on the account asked for, and on the only one when none is', async () => {
    const acme = await createTestTeam(db, { accountId: ACME.id });
    const capy = await createTestTeam(db, { accountId: CAPY.id, inboxId: 9 });
    rails = () => Response.json(session({ accounts: [ACME, CAPY] }));
    const forCapy = await call('propose_changes', { ...CHANGES, account_id: CAPY.id });
    rails = () => Response.json(session());
    const forAcme = await call('propose_changes', CHANGES);

    expect(forCapy.review_url).toBe(`https://app.example.com/app/accounts/${CAPY.id}/ai-agent/review/${forCapy.set_id}`);
    expect(await getSet(db, capy.teamId, forCapy.set_id)).not.toBeNull();
    expect(await getSet(db, acme.teamId, forAcme.set_id)).not.toBeNull();
  });

  it("refuses someone else's account in every account tool", async () => {
    await createTestTeam(db, { accountId: 99 });
    const tools = { get_train: {}, propose_changes: CHANGES, list_change_sets: {}, get_spend: {}, list_sources: {} };

    for (const [name, args] of Object.entries(tools)) {
      expect(await toolText(name, { ...args, account_id: 99 })).toBe("You can't manage account 99 with this connection.");
    }
    expect(await setCount()).toBe(0);
  });

  it('keeps a key in its own account', async () => {
    const { teamId } = await createTestTeam(db, { accountId: ACME.id });
    await createTestTeam(db, { accountId: 99, inboxId: 9 });
    const key = await newKey(teamId);

    expect(await toolText('propose_changes', { ...CHANGES, account_id: 99 }, key)).toBe("You can't manage account 99 with this connection.");
    expect(await setCount()).toBe(0);
    expect(await call('list_accounts', {}, key)).toEqual({ accounts: [{ ...ACME, connected: true, mode: 'draft' }] });
    expect((await call('propose_changes', { ...CHANGES, account_id: ACME.id }, key)).saved).toBe(1);
  });

  it('says when an account has no Magpie yet', async () => {
    expect(await toolText('get_train')).toBe("Magpie isn't connected to this account yet. Add a website or a chat widget first.");
  });

  it('signs the suggestion with the person and their app', async () => {
    const { teamId } = await createTestTeam(db, { accountId: ACME.id });
    const { set_id: setId } = await call('propose_changes', CHANGES);

    expect((await getSet(db, teamId, setId))!.set.created_by).toBe('Ada (Claude Code)');
  });

  it('lists sources', async () => {
    const { teamId } = await createTestTeam(db, { accountId: ACME.id });
    const other = await createTestTeam(db, { accountId: CAPY.id, inboxId: 9 });
    await addWebsite(db, teamId, 'https://acme.example.com');
    await addFile(db, teamId, { name: 'prices.pdf', type: 'application/pdf', data: Buffer.from('x') });
    await addWebsite(db, teamId, 'https://docs.example.com');
    await db.query("update agent.knowledge_sources set title = 'Our docs', status = 'failed', error = 'No pages found.' where url = 'https://docs.example.com'");
    await addWebsite(db, other.teamId, 'https://capy.example.com');

    const reading = { id: expect.any(Number), status: 'reading', pages: 0, error: null };
    expect(await call('list_sources')).toEqual({
      sources: [
        { ...reading, kind: 'website', name: 'https://acme.example.com' },
        { ...reading, kind: 'file', name: 'prices.pdf' },
        { ...reading, kind: 'website', name: 'Our docs', status: 'failed', error: 'No pages found.' },
      ],
    });
  });

  it("hides what a scope doesn't allow", async () => {
    await createTestTeam(db, { accountId: ACME.id });
    rails = () => Response.json(session({ scopes: ['magpie:read'] }));

    const tools = (await listTools(MCP_URL, TOKEN, fetchFn)).map(tool => tool.name);
    expect(tools).toContain('list_sources');
    expect(tools).not.toContain('propose_changes');
    const refused = (await (await post('tools/call', { name: 'propose_changes', arguments: CHANGES })).json()) as any;
    expect(refused.error).toEqual({ code: -32602, message: 'Unknown tool: propose_changes' });
    expect(await setCount()).toBe(0);
  });

  it('tells apps what account_id is for and which tools only read', async () => {
    const tools = (await listTools(MCP_URL, TOKEN, fetchFn)) as any[];
    const named = (name: string) => tools.find(tool => tool.name === name);

    expect(named('list_sources').inputSchema.properties.account_id).toMatchObject({
      type: 'integer',
      description: 'Which account, from list_accounts. Needed when you manage more than one.',
    });
    expect(named('list_sources').inputSchema.required).toBeUndefined();
    expect(named('list_accounts').inputSchema.properties).toEqual({});
    expect(tools.filter(tool => !tool.annotations.readOnlyHint).map(tool => tool.name)).toEqual(['propose_changes', 'create_account', 'add_website', 'create_chat_widget']);
  });
});

// What callApp sends, and what the person sees when it's unclear whether that worked.
const newThing = { body: {}, ifUnclear: MAY_HAVE_WORKED };
const caller = (changes: Partial<McpCaller> = {}): McpCaller => ({ kind: 'oauth', name: 'Ada (Claude Code)', scopes: ['magpie:manage'], accounts: [ACME], token: TOKEN, ...changes });

describe('callApp', () => {
  it('sends the body and gives back the answer', async () => {
    rails = () => Response.json({ account: CAPY }, { status: 201 });

    expect(await callApp(oauth, caller(), '/internal/mcp/accounts', { ...newThing, body: { name: 'Capybaroar' } })).toEqual({ account: CAPY });
    const { url, init } = asked[0]!;
    expect(url).toBe('https://app.internal.example.com/internal/mcp/accounts');
    expect(init).toMatchObject({ method: 'POST', body: '{"name":"Capybaroar"}' });
    expect(new Headers(init.headers).get('x-mcp-token')).toBe(TOKEN);
    expect(new Headers(init.headers).get('content-type')).toBe('application/json');
  });

  it("shows Rails' own sentence for a 4xx", async () => {
    rails = () => Response.json({ error: 'That website is already added.' }, { status: 422 });

    await expect(callApp(oauth, caller(), '/internal/mcp/accounts/4/websites', newThing)).rejects.toThrow(new ToolError('That website is already added.'));
  });

  const unclear: [string, () => Response | Promise<Response>][] = [
    ['a 5xx, whatever it says', () => Response.json({ error: 'PG::ConnectionBad at 10.0.0.1' }, { status: 500 })],
    ['an answer that is not JSON', () => new Response('<h1>Hello</h1>')],
    ['an app that is down', () => Promise.reject(new TypeError(`fetch failed with ${TOKEN}`))],
  ];
  const refused: typeof unclear = [
    ['a token that just ended', () => Response.json({ error: 'invalid_token' }, { status: 401 })],
    ['a busy app', () => new Response('Retry later\n', { status: 429 })],
    ['a 4xx without a sentence', () => Response.json({ error: '' }, { status: 422 })],
    ['a redirect', () => new Response(null, { status: 302, headers: { location: 'https://elsewhere.example.com' } })],
  ];

  it.each([...unclear, ...refused])('asks to try a GET again after %s', async (_case, answer) => {
    rails = answer;

    await expect(callApp(oauth, caller(), '/internal/mcp/session')).rejects.toThrow(new ToolError(TRY_AGAIN));
  });

  it.each(unclear)('asks to check a POST first after %s', async (_case, answer) => {
    rails = answer;

    await expect(callApp(oauth, caller(), '/internal/mcp/accounts', newThing)).rejects.toThrow(new ToolError(MAY_HAVE_WORKED));
  });

  it.each(refused)('asks to try a POST again after %s, because nothing was made', async (_case, answer) => {
    rails = answer;

    await expect(callApp(oauth, caller(), '/internal/mcp/accounts', newThing)).rejects.toThrow(new ToolError(TRY_AGAIN));
  });

  it.each(['//elsewhere.example.com/internal', 'https://elsewhere.example.com/', '/\\elsewhere.example.com', 'http://app.internal.example.com/'])(
    'never sends the token to another origin: %s',
    async path => {
      await expect(callApp(oauth, caller(), path)).rejects.toThrow('another origin');
      expect(asked).toEqual([]);
    },
  );

  it('never runs for a key, which names no person', async () => {
    await expect(callApp(oauth, caller({ kind: 'key', token: null }), '/internal/mcp/session')).rejects.toThrow();
    expect(asked).toEqual([]);
  });
});

describe('the OAuth settings', () => {
  const env = {
    DATABASE_URL: 'postgres://localhost/agent',
    APP_URL: 'https://app.internal.example.com',
    APP_PUBLIC_URL: 'https://app.example.com/',
    PUBLIC_URL: 'https://agent.example.com/',
    ENCRYPTION_KEY,
    INTERNAL_API_KEY: SERVICE_KEY,
  };

  it('is off unless MCP_OAUTH is on', () => {
    expect(oauthFrom(loadConfig(env))).toBeUndefined();
  });

  it('takes the addresses from the config', () => {
    const signIn = { appUrl: 'https://app.internal.example.com', serviceKey: SERVICE_KEY, resource: MCP_URL };

    expect(oauthFrom(loadConfig({ ...env, MCP_OAUTH: 'on' }))).toEqual({ ...signIn, issuer: 'https://app.example.com' });
    expect(oauthFrom(loadConfig({ ...env, MCP_OAUTH: 'on', APP_PUBLIC_URL: undefined }))).toEqual({ ...signIn, issuer: 'https://app.internal.example.com' });
  });

  it('needs INTERNAL_API_KEY', () => {
    expect(() => loadConfig({ ...env, MCP_OAUTH: 'on', INTERNAL_API_KEY: undefined })).toThrow('INTERNAL_API_KEY: set it when MCP_OAUTH is on');
  });
});
