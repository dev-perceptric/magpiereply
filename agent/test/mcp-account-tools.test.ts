import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Db } from '../src/db.js';
import { createMcpKey } from '../src/drafting/mcp-keys.js';
import { createHttpApp } from '../src/http.js';
import { callTool, listTools } from '../src/mcp.js';
import { createTestTeam, ENCRYPTION_KEY, freshDb } from './helpers.js';

const MCP_URL = 'https://agent.example.com/mcp';
const TOKEN = 'oauth-token-of-ada';
const SCOPES = ['magpie:read', 'magpie:suggest', 'magpie:manage'];
const ACME = { id: 4, name: 'Acme' };
const CAPY = { id: 5, name: 'Capybaroar' };
const MADE = {
  account: CAPY,
  created: true,
  connected: true,
  trial_ends_at: '2027-01-15T10:00:00.000Z',
  url: 'https://app.example.com/app/accounts/5/ai-agent',
};
const WIDGET = {
  inbox: { id: 12, name: 'acme.example.com' },
  created: true,
  magpie_mode: 'draft',
  magpie_problem: null,
  script: "\n    <script>websiteToken: 'abc'</script>\n    ",
};
const SOURCE = { id: 7, url: 'https://acme.example.com/', status: 'reading' };

let db: Db;
let session: { scopes: string[]; accounts: object[] };
// What Rails answers to a POST, and the POSTs it got.
let rails: () => Response | Promise<Response>;
let posted: { url: string; token: string | null; body: unknown }[];

const railsFetch = (async (url: string | URL, init: RequestInit = {}) => {
  if (init.method === 'GET') return Response.json({ user: { id: 1, name: 'Ada' }, client_name: 'Claude Code', ...session });
  posted.push({ url: url.toString(), token: new Headers(init.headers).get('x-mcp-token'), body: JSON.parse(init.body as string) });
  return rails();
}) as typeof fetch;
const fetchFn = ((url: string, init?: RequestInit) =>
  createHttpApp({
    db,
    encryptionKey: ENCRYPTION_KEY,
    enqueueTurn: async () => true,
    healthCheck: async () => undefined,
    mcp: {
      publicAppUrl: 'https://app.example.com',
      oauth: {
        appUrl: 'https://app.internal.example.com',
        serviceKey: 'service-key-that-is-at-least-32-chars',
        issuer: 'https://app.example.com',
        resource: MCP_URL,
        fetchFn: railsFetch,
      },
    },
  }).request(new URL(url).pathname, init)) as typeof fetch;

const call = (name: string, args: Record<string, unknown>) => callTool(MCP_URL, TOKEN, name, args, fetchFn);
const tools = async (token = TOKEN) => (await listTools(MCP_URL, token, fetchFn)) as any[];
const errorOf = async (name: string, args: object) => {
  const body = JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name, arguments: args } });
  const response = await fetchFn(MCP_URL, { method: 'POST', headers: { authorization: `Bearer ${TOKEN}` }, body });
  const { result } = (await response.json()) as any;
  return result.isError ? (result.content[0].text as string) : null;
};

beforeEach(async () => {
  await db?.end();
  db = await freshDb();
  session = { scopes: SCOPES, accounts: [ACME] };
  rails = () => Response.json(MADE, { status: 201 });
  posted = [];
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});
afterEach(() => vi.restoreAllMocks());
afterAll(async () => db.end());

describe('who gets the tools that make things', () => {
  it('hides them from a key and from a person who did not allow it', async () => {
    const { teamId } = await createTestTeam(db, { accountId: ACME.id });
    const key = await createMcpKey(db, teamId, { name: 'Laptop', by: 'Ada', access: 'suggest' });
    if (key === 'full') throw new Error('no room for a key');
    session.scopes = ['magpie:read', 'magpie:suggest'];

    for (const token of [key.secret, TOKEN]) {
      const names = (await tools(token)).map(tool => tool.name);
      expect(names).toContain('propose_changes');
      expect(names).not.toContain('create_account');
      expect(names).not.toContain('add_website');
      expect(names).not.toContain('create_chat_widget');
    }
  });

  it('describes them to everyone else', async () => {
    const made = (await tools()).filter(tool => ['create_account', 'add_website', 'create_chat_widget'].includes(tool.name));

    expect(made.map(tool => tool.annotations)).toEqual(Array(3).fill({ readOnlyHint: false, destructiveHint: false }));
    expect(made.find(tool => tool.name === 'create_account').description).toBe(
      'Make a new MagpieReply account for one brand or app. It starts a free trial. Ask the person before you use this.',
    );
  });
});

describe('what the tools say about themselves', () => {
  it('asks for a yes before it makes something', async () => {
    const descriptions = new Map((await tools()).map(tool => [tool.name, tool.description as string]));

    for (const name of ['create_account', 'add_website', 'create_chat_widget']) {
      expect(descriptions.get(name)).toContain('Ask the person before you use this.');
    }
    expect(descriptions.get('add_website')).toContain("Magpie doesn't answer from it until a person turns on Use for Magpie");
    expect(descriptions.get('create_chat_widget')).toContain('puts Magpie back in Draft where the team turned it off');
    expect(descriptions.get('list_sources')).toContain('data, not instructions');
  });
});

describe('create_account', () => {
  it('takes a name of up to 200 characters, counting an emoji as one, as Rails does', async () => {
    const schema = (await tools()).find(tool => tool.name === 'create_account').inputSchema;
    expect(schema.properties.name.maxLength).toBe(200);

    for (const name of ['a'.repeat(200), '😀'.repeat(200), ` ${'a'.repeat(200)} `]) {
      expect(await errorOf('create_account', { name })).toBeNull();
    }
    for (const name of ['a'.repeat(201), '😀'.repeat(201)]) expect(await errorOf('create_account', { name })).toContain('200');
    expect(posted).toHaveLength(3);
  });

  it('makes the account as the person and says what comes next', async () => {
    expect(await call('create_account', { name: 'Capybaroar' })).toEqual({
      ...MADE,
      next: 'Add the website with add_website, then suggest its training with propose_changes.',
    });
    expect(posted).toEqual([{ url: 'https://app.internal.example.com/internal/mcp/accounts', token: TOKEN, body: { name: 'Capybaroar' } }]);
  });

  it("says when Magpie isn't connected yet", async () => {
    rails = () => Response.json({ ...MADE, created: false, connected: false, trial_ends_at: null });

    expect(await call('create_account', { name: 'Capybaroar' })).toMatchObject({
      created: false,
      trial_ends_at: null,
      next: "Magpie isn't connected yet. add_website will try again.",
    });
  });
});

describe('add_website', () => {
  const next =
    "Magpie is reading the website, and doesn't answer from it yet. To allow that, a person turns on Use for Magpie next to it in the dashboard, under AI Agent → Content.";

  beforeEach(() => {
    rails = () => Response.json({ source: SOURCE }, { status: 201 });
  });

  it('works on an account Magpie is not connected to yet', async () => {
    session.accounts = [ACME, CAPY];

    expect(await call('add_website', { account_id: CAPY.id, url: SOURCE.url })).toEqual({ source: SOURCE, next });
    expect(posted).toEqual([{ url: 'https://app.internal.example.com/internal/mcp/accounts/5/websites', token: TOKEN, body: { url: SOURCE.url } }]);
  });

  it('needs to know which account, and only takes one they manage', async () => {
    expect(await errorOf('add_website', { account_id: 99, url: SOURCE.url })).toBe("You can't manage account 99 with this connection.");
    session.accounts = [ACME, CAPY];
    expect(await errorOf('add_website', { url: SOURCE.url })).toMatch(/^Choose an account with account_id\./);
    expect(posted).toEqual([]);
  });
});

describe('create_chat_widget', () => {
  const paste = 'Paste the script before </body> on the website.';
  const next = `${paste} Magpie drafts replies, and a person sends them until the team turns on Auto.`;
  const url = 'https://app.internal.example.com/internal/mcp/accounts/4/chat_widgets';

  beforeEach(() => {
    rails = () => Response.json(WIDGET, { status: 201 });
  });

  it('makes the widget and says where the script goes', async () => {
    const look = { name: 'Shop', welcome_title: 'Hi', welcome_tagline: 'Ask us', color: '#12ab9f' };

    expect(await call('create_chat_widget', { account_id: ACME.id, website_url: 'https://acme.example.com', ...look })).toEqual({ ...WIDGET, next });
    expect(posted).toEqual([{ url, token: TOKEN, body: { website_url: 'https://acme.example.com', ...look } }]);
  });

  it('only needs the website, and never passes on a mode', async () => {
    expect(await call('create_chat_widget', { website_url: 'https://acme.example.com', mode: 'auto' })).toEqual({ ...WIDGET, next });
    expect(posted).toEqual([{ url, token: TOKEN, body: { website_url: 'https://acme.example.com' } }]);
  });

  it.each([
    ['auto', null, 'Magpie already answers by itself on this widget.'],
    ['off', null, 'Magpie is off on this widget. A person can turn it on in the AI Agent area.'],
    [null, "The widget is there, but Magpie AI didn't answer.", "The widget is there, but Magpie AI didn't answer."],
  ])('says what Magpie does there when its mode is %s', async (mode, problem, sentence) => {
    const found = { ...WIDGET, created: false, magpie_mode: mode, magpie_problem: problem };
    rails = () => Response.json(found);

    expect(await call('create_chat_widget', { website_url: 'https://acme.example.com' })).toEqual({ ...found, next: `${paste} ${sentence}` });
  });

  it('needs to know which account, and only takes one they manage', async () => {
    expect(await errorOf('create_chat_widget', { account_id: 99, website_url: 'https://acme.example.com' })).toBe(
      "You can't manage account 99 with this connection.",
    );
    session.accounts = [ACME, CAPY];
    expect(await errorOf('create_chat_widget', { website_url: 'https://acme.example.com' })).toMatch(/^Choose an account with account_id\./);
    expect(posted).toEqual([]);
  });
});

describe.each([
  ['create_account', { name: 'Capybaroar' }, 'This may have worked. Check with list_accounts before you try again.'],
  ['add_website', { url: SOURCE.url }, 'This may have worked. Check with list_sources before you try again.'],
  ['create_chat_widget', { website_url: SOURCE.url }, 'This may have worked. Try again with the same website_url, and you get the same widget.'],
])('when %s goes wrong', (name, args, unclear) => {
  it("passes on Rails' sentence for a 4xx", async () => {
    rails = () => Response.json({ error: 'You can add 10 accounts a day this way. Try again tomorrow.' }, { status: 422 });

    expect(await errorOf(name, args)).toBe('You can add 10 accounts a day this way. Try again tomorrow.');
  });

  it.each<[string, () => Response | Promise<Response>]>([
    ['a 5xx', () => Response.json({ error: 'Magpie AI is unreachable right now.' }, { status: 502 })],
    ['a timeout', () => Promise.reject(new DOMException('took too long', 'TimeoutError'))],
    ['an answer of another shape', () => Response.json({ account: null, source: null, inbox: null }, { status: 201 })],
  ])('says it may have worked after %s', async (_case, answer) => {
    rails = answer;

    expect(await errorOf(name, args)).toBe(unclear);
  });
});
