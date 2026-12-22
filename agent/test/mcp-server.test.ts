import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import type { Db } from '../src/db.js';
import { createMcpKey, revokeMcpKey } from '../src/drafting/mcp-keys.js';
import { getSet } from '../src/drafting/store.js';
import { createHttpApp } from '../src/http.js';
import { callTool, listTools } from '../src/mcp.js';
import { publishTrain } from '../src/train/releases.js';
import { getSection, saveSection } from '../src/train/sections.js';
import { createTestTeam, ENCRYPTION_KEY, freshDb, internalApp, internalCall, POLICY_DEFAULTS } from './helpers.js';

const ACCOUNT_ID = 4;
const OTHER_ACCOUNT_ID = 5;
const MCP_URL = 'https://agent.example.com/mcp';
const KEYS = `/internal/accounts/${ACCOUNT_ID}/ai/mcp_keys`;
const POLICY = { id: 'p1', category: 'other' as const, title: 'Refund window', text: 'Refunds within 30 days.', enabled: true, ...POLICY_DEFAULTS };
const NEW_POLICY = { section: 'guidance', op: 'add', value: { category: 'other', title: 'Shipping', text: 'We ship in 2 days.' }, reason: 'From our wiki.' };

let db: Db;
let teamId: number;
let secret: string;

const app = () =>
  createHttpApp({
    db,
    encryptionKey: ENCRYPTION_KEY,
    enqueueTurn: async () => true,
    healthCheck: async () => undefined,
    mcp: { publicAppUrl: 'https://app.example.com' },
  });
// Our own MCP client drives the server, so both sides of the transport check each other.
const fetchFn = ((url: string, init?: RequestInit) => app().request(new URL(url).pathname, init)) as typeof fetch;
const call = (name: string, args: Record<string, unknown> = {}, key = secret) => callTool(MCP_URL, key, name, args, fetchFn) as Promise<any>;
const post = (body: string, headers: Record<string, string> = {}) =>
  app().request('/mcp', { method: 'POST', headers: { authorization: `Bearer ${secret}`, 'content-type': 'application/json', ...headers }, body });

async function newKey(team: number, name = 'Claude'): Promise<{ id: number; secret: string }> {
  const created = await createMcpKey(db, team, { name, by: 'Ada' });
  if (created === 'full') throw new Error('no room for a key');
  return { id: created.key.id, secret: created.secret };
}

beforeEach(async () => {
  await db?.end();
  db = await freshDb();
  ({ teamId } = await createTestTeam(db, { accountId: ACCOUNT_ID }));
  ({ secret } = await newKey(teamId));
});
afterAll(async () => db.end());

describe('MCP server', () => {
  it('lists the four tools and nothing that publishes', async () => {
    const tools = await listTools(MCP_URL, secret, fetchFn);

    expect(tools.map(tool => tool.name)).toEqual(['get_train', 'propose_changes', 'list_change_sets', 'get_spend']);
    const schema = (tools[1] as any).inputSchema;
    expect(schema.type).toBe('object');
    expect(schema.required).toEqual(['note', 'changes']);
  });

  it('proposes changes into a review set', async () => {
    const result = await call('propose_changes', { note: 'Shipping rules', changes: [NEW_POLICY, { ...NEW_POLICY, section: 'tools' }] }).catch(error => error);
    // A section AI may never touch fails the whole list, so the caller can fix it.
    expect(String(result)).toContain('propose_changes failed');

    const proposed = await call('propose_changes', { note: 'Shipping rules', changes: [NEW_POLICY, { section: 'guidance', op: 'remove', item_id: 'missing' }] });

    expect(proposed).toEqual({
      set_id: expect.any(Number),
      saved: 1,
      dropped: 1,
      review_url: `https://app.example.com/app/accounts/${ACCOUNT_ID}/ai-agent/review/${proposed.set_id}`,
    });
    const found = (await getSet(db, teamId, proposed.set_id))!;
    expect(found.set).toMatchObject({ origin: 'mcp', status: 'ready', request: 'Shipping rules', dropped: 1, created_by: 'Claude' });
    expect(found.changes).toHaveLength(1);
    expect(found.changes[0]).toMatchObject({
      status: 'pending',
      value: { title: 'Shipping' },
      sources: [{ kind: 'request', title: 'Shipping rules', url: null, conversation_id: null, turn_id: null }],
    });
  });

  it('proposing leaves the draft alone', async () => {
    await call('propose_changes', { note: 'Shipping rules', changes: [NEW_POLICY] });

    expect((await call('get_train')).guidance).toEqual([]);
  });

  it('reads the draft by default and the live version when asked', async () => {
    await saveSection(db, teamId, 'guidance', { items: [POLICY] }, null);
    await publishTrain(db, teamId, { note: '', by: null });
    const { updatedAt } = await getSection(db, teamId, 'draft', 'guidance');
    await saveSection(db, teamId, 'guidance', { items: [{ ...POLICY, title: 'Refunds' }] }, updatedAt);

    const draft = await call('get_train');
    const live = await call('get_train', { state: 'live' });

    expect(draft.guidance[0].title).toBe('Refunds');
    expect(live.guidance[0].title).toBe('Refund window');
    expect(Object.keys(draft.agent)).toEqual(['persona', 'company_summary']);
  });

  it('refuses a request without a key', async () => {
    const response = await app().request('/mcp', { method: 'POST', body: '{}' });

    expect(response.status).toBe(401);
    await expect(listTools(MCP_URL, 'mr_mcp_wrong', fetchFn)).rejects.toThrow('The app refused the sign-in.');
  });

  it('refuses a revoked key', async () => {
    const key = await newKey(teamId, 'Old laptop');
    expect(await listTools(MCP_URL, key.secret, fetchFn)).toHaveLength(4);

    expect(await revokeMcpKey(db, teamId, key.id)).toBe(true);

    await expect(listTools(MCP_URL, key.secret, fetchFn)).rejects.toThrow('The app refused the sign-in.');
  });

  it('keeps teams apart', async () => {
    const { teamId: otherTeam } = await createTestTeam(db, { accountId: OTHER_ACCOUNT_ID, inboxId: 9 });
    await saveSection(db, otherTeam, 'guidance', { items: [POLICY] }, null);
    const other = await newKey(otherTeam);

    expect((await call('get_train')).guidance).toEqual([]);
    expect((await call('get_train', {}, other.secret)).guidance).toHaveLength(1);
    await call('propose_changes', { note: 'Ours', changes: [NEW_POLICY] }, other.secret);
    expect((await call('list_change_sets')).sets).toEqual([]);
    expect((await call('list_change_sets', {}, other.secret)).sets).toHaveLength(1);
  });

  it('get_spend gives money as text with 5 and 2 decimals', async () => {
    await db.query("insert into agent.usage (team_id, kind, cost_usd) values ($1, 'ask', 0.0123)", [teamId]);
    await db.query('update agent.teams set monthly_cap_usd = 25 where id = $1', [teamId]);

    expect(await call('get_spend')).toEqual({
      month: { cost_usd: '0.01230', cap_usd: '25.00', cap_reached: false },
      drafting: { requests_used: 1, requests_limit: 100, builds_used: 0, builds_limit: 3 },
    });
  });

  it('a bad change list is a tool error', async () => {
    const answer = await post(
      JSON.stringify({ jsonrpc: '2.0', id: 7, method: 'tools/call', params: { name: 'propose_changes', arguments: { note: 'Empty', changes: [] } } }),
    );

    expect(answer.status).toBe(200);
    expect(await answer.json()).toEqual({
      jsonrpc: '2.0',
      id: 7,
      result: { isError: true, content: [{ type: 'text', text: expect.stringContaining('changes') }] },
    });
    expect((await call('list_change_sets')).sets).toEqual([]);
  });

  it('answers protocol mistakes with JSON-RPC errors', async () => {
    const error = async (body: unknown) => ((await (await post(typeof body === 'string' ? body : JSON.stringify(body))).json()) as any).error.code;

    expect(await error({ jsonrpc: '2.0', id: 1, method: 'resources/list' })).toBe(-32601);
    expect(await error({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'publish' } })).toBe(-32602);
    expect(await error([])).toBe(-32600);
    expect(await error('not json')).toBe(-32700);
  });

  it('answers ping, and takes notifications without a body', async () => {
    const ping = await post(JSON.stringify({ jsonrpc: '2.0', id: 3, method: 'ping' }));
    expect(await ping.json()).toEqual({ jsonrpc: '2.0', id: 3, result: {} });

    const notice = await post(JSON.stringify({ jsonrpc: '2.0', method: 'notifications/cancelled' }));
    expect(notice.status).toBe(202);
    expect(await notice.text()).toBe('');
  });

  it('refuses a body over 1 MB and a GET', async () => {
    expect((await post(JSON.stringify({ pad: 'x'.repeat(1024 * 1024) }))).status).toBe(413);
    expect((await app().request('/mcp', { headers: { authorization: `Bearer ${secret}` } })).status).toBe(405);
  });
});

describe('MCP keys', () => {
  const routes = (path: string, method: string, body?: unknown) => internalApp(db).request(path, internalCall(method, body));

  it('creates a key once and stores only its hash', async () => {
    const created = await routes(KEYS, 'POST', { name: 'Work laptop', by: 'Ada' });
    const body = (await created.json()) as any;

    expect(created.status).toBe(201);
    expect(body).toEqual({
      key: { id: expect.any(Number), name: 'Work laptop', created_at: expect.any(String), last_used_at: null },
      secret: expect.stringMatching(/^mr_mcp_/),
      url: 'https://agent.example.com/mcp',
    });
    const stored = await db.query('select * from agent.mcp_keys where id = $1', [body.key.id]);
    expect(JSON.stringify(stored.rows[0])).not.toContain(body.secret);
    const listed = await (await routes(KEYS, 'GET')).text();
    expect(listed).toContain('Work laptop');
    expect(listed).not.toContain(body.secret);
    expect(listed).not.toContain(stored.rows[0].key_hash);
    expect(await listTools(MCP_URL, body.secret, fetchFn)).toHaveLength(4);
  });

  it('refuses a sixth key with the sentence', async () => {
    const answers = await Promise.all(Array.from({ length: 6 }, (_, index) => routes(KEYS, 'POST', { name: `Key ${index}`, by: 'Ada' })));

    // One key exists already, so four of the six fit, even when they race.
    expect(answers.map(answer => answer.status).sort()).toEqual([201, 201, 201, 201, 409, 409]);
    const refused = answers.find(answer => answer.status === 409)!;
    expect(await refused.json()).toEqual({ error: 'You can have 5 keys. Revoke one to make another.' });
  });

  it('a revoked key leaves the list and frees its place', async () => {
    const [first] = ((await (await routes(KEYS, 'GET')).json()) as any).keys;

    expect((await routes(`${KEYS}/${first.id}`, 'DELETE')).status).toBe(200);

    expect(await (await routes(KEYS, 'GET')).json()).toEqual({ keys: [] });
    expect((await routes(`${KEYS}/${first.id}`, 'DELETE')).status).toBe(404);
  });

  it("answers 404 for another team's key and 422 for a missing name", async () => {
    const { teamId: otherTeam } = await createTestTeam(db, { accountId: OTHER_ACCOUNT_ID, inboxId: 9 });
    const other = await newKey(otherTeam);

    expect((await routes(`${KEYS}/${other.id}`, 'DELETE')).status).toBe(404);
    expect((await routes(KEYS, 'POST', { name: ' ', by: 'Ada' })).status).toBe(422);
  });

  it('notes when a key was last used', async () => {
    await call('get_spend');

    const [key] = ((await (await routes(KEYS, 'GET')).json()) as any).keys;
    expect(key.last_used_at).toEqual(expect.any(String));
  });
});
