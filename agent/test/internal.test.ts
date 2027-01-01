import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { encrypt } from '../src/crypto.js';
import { SignInLostError } from '../src/imports/types.js';
import { decrypt, hashHookId } from '../src/crypto.js';
import type { Db } from '../src/db.js';
import { createHttpApp } from '../src/http.js';
import { findTeamByHookHash, findTeamByPanelHash } from '../src/repo.js';
import { ENCRYPTION_KEY, freshDb } from './helpers.js';

let db: Db;
const queued = { reads: [] as number[], readKinds: [] as string[], syncs: [] as number[], replays: [] as number[] };
const KEY = 'internal-key-that-is-at-least-32-chars';

let choosers: Record<string, () => Promise<unknown[]>> | undefined;

function app() {
  return createHttpApp({
    db,
    encryptionKey: ENCRYPTION_KEY,
    enqueueTurn: async () => true,
    healthCheck: async () => undefined,
    internal: {
      internalApiKey: KEY,
      publicUrl: 'https://agent.example.com',
      enqueueRead: async (sourceId, kind) => {
        queued.reads.push(sourceId);
        queued.readKinds.push(kind);
      },
      enqueueSync: async teamId => {
        queued.syncs.push(teamId);
      },
      enqueueReplay: async evalRunId => {
        queued.replays.push(evalRunId);
      },
      enqueueQuestions: async () => undefined,
      apps: { publicUrl: 'https://agent.example.com', env: {} },
      choosers: choosers as never,
    },
  });
}

const call = (method: string, body?: unknown, key = KEY) => ({
  method,
  headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
  body: body === undefined ? undefined : JSON.stringify(body),
});
const connect = { name: 'Acme', bot_id: 7, bot_token: 'bot-key', bot_secret: 'bot-secret' };

beforeEach(async () => {
  db ??= await freshDb();
  await db.query('truncate agent.teams restart identity cascade');
  queued.reads = [];
  queued.readKinds = [];
  queued.syncs = [];
  queued.replays = [];
  choosers = undefined;
});

afterAll(async () => {
  await db?.end();
});

describe('the internal API for the settings page', () => {
  it('refuses a missing or wrong key', async () => {
    expect((await app().request('/internal/accounts/4')).status).toBe(401);
    expect((await app().request('/internal/accounts/4', call('GET', undefined, 'wrong'))).status).toBe(401);
  });

  it('reports an account that was never connected as off', async () => {
    const response = await app().request('/internal/accounts/4', call('GET'));
    expect(await response.json()).toEqual({ connected: false, mode: 'off', inbox_ids: [], inboxes: [] });
  });

  it('connects an account with its bot and hands back working webhook and panel addresses', async () => {
    const response = await app().request('/internal/accounts/4/connect', call('POST', connect));
    const body = (await response.json()) as { hook_url: string; panel_url: string };
    expect(response.status).toBe(200);

    const hookId = body.hook_url.replace('https://agent.example.com/hooks/magpie/', '');
    const panelKey = body.panel_url.replace('https://agent.example.com/panel/', '');
    const team = await findTeamByHookHash(db, hashHookId(hookId));
    expect(team).toMatchObject({ accountId: 4, botId: 7, mode: 'draft' });
    expect(decrypt(team!.botTokenEnc, ENCRYPTION_KEY)).toBe('bot-key');
    expect(await findTeamByPanelHash(db, hashHookId(panelKey))).toMatchObject({ accountId: 4 });
  });

  it('connects an account with a name of up to 200 characters, the most an AI app can give one', async () => {
    const connectAs = async (name: string) => (await app().request('/internal/accounts/4/connect', call('POST', { ...connect, name }))).status;

    expect(await connectAs('😀'.repeat(200))).toBe(200);
    expect(await connectAs('😀'.repeat(201))).toBe(422);
  });

  it('reconnecting replaces both addresses, so old ones stop working', async () => {
    const first = (await (await app().request('/internal/accounts/4/connect', call('POST', connect))).json()) as { hook_url: string; panel_url: string };
    await app().request('/internal/accounts/4/connect', call('POST', connect));
    const oldHook = first.hook_url.split('/').pop()!;
    const oldPanel = first.panel_url.split('/').pop()!;
    expect(await findTeamByHookHash(db, hashHookId(oldHook))).toBeNull();
    expect(await findTeamByPanelHash(db, hashHookId(oldPanel))).toBeNull();
  });

  it('sets the mode and exactly the chosen inboxes', async () => {
    await app().request('/internal/accounts/4/connect', call('POST', connect));
    await app().request('/internal/accounts/4', call('PUT', { mode: 'draft', inbox_ids: [1, 2, 3] }));
    const response = await app().request('/internal/accounts/4', call('PUT', { mode: 'draft', inbox_ids: [2, 5] }));
    expect(await response.json()).toMatchObject({ connected: true, mode: 'draft', inbox_ids: [2, 5], inboxes: [{ inbox_id: 2, mode: 'draft', audience: 'everyone' }, { inbox_id: 5, mode: 'draft', audience: 'everyone' }] });

    const off = await app().request('/internal/accounts/4', call('PUT', { mode: 'off', inbox_ids: [] }));
    expect(await off.json()).toEqual({ connected: true, reads_voice_notes: false, mode: 'off', inbox_ids: [], inboxes: [] });
  });

  it("won't set Auto mode yet or settings for an account that isn't connected", async () => {
    expect((await app().request('/internal/accounts/4', call('PUT', { mode: 'draft', inbox_ids: [1] }))).status).toBe(409);
    await app().request('/internal/accounts/4/connect', call('POST', connect));
    expect((await app().request('/internal/accounts/4', call('PUT', { mode: 'auto', inbox_ids: [1] }))).status).toBe(422);
  });

  it('is off entirely when no key is configured', async () => {
    const plain = createHttpApp({ db, encryptionKey: ENCRYPTION_KEY, enqueueTurn: async () => true, healthCheck: async () => undefined });
    expect((await plain.request('/internal/accounts/4', call('GET'))).status).toBe(404);
  });
});

describe('websites and files', () => {
  const upload = (name: string, content: string) => {
    const form = new FormData();
    form.append('file', new Blob([content]), name);
    return { method: 'POST', headers: { authorization: `Bearer ${KEY}` }, body: form };
  };

  it('adds a website, queues a read and lists it', async () => {
    await app().request('/internal/accounts/4/connect', call('POST', connect));
    const added = await app().request('/internal/accounts/4/sources', call('POST', { url: 'https://tidewell.example.com/help' }));
    expect(added.status).toBe(201);
    const { source } = (await added.json()) as { source: { id: number } };
    expect(queued.reads).toEqual([source.id]);
    expect(queued.readKinds).toEqual(['website']);

    const listed = (await (await app().request('/internal/accounts/4/sources', call('GET'))).json()) as { sources: unknown[] };
    expect(listed.sources).toEqual([
      {
        id: source.id,
        kind: 'website',
        name: 'https://tidewell.example.com/help',
        title: null,
        use_for_magpie: true,
        status: 'reading',
        error: null,
        pages: 0,
        read_at: null,
        found: null,
        settings: {},
        provider: null,
      },
    ]);
  });

  it('adds a website that stays switched off until someone turns it on', async () => {
    await app().request('/internal/accounts/4/connect', call('POST', connect));
    const added = await app().request('/internal/accounts/4/sources', call('POST', { url: 'https://tidewell.example.com', use_for_magpie: false }));

    expect(added.status).toBe(201);
    const { source } = (await added.json()) as { source: { id: number; use_for_magpie: boolean } };
    expect(source.use_for_magpie).toBe(false);
    expect(queued.reads).toEqual([source.id]);
  });

  it('refuses a duplicate website, a bad address and a site without http', async () => {
    await app().request('/internal/accounts/4/connect', call('POST', connect));
    await app().request('/internal/accounts/4/sources', call('POST', { url: 'https://tidewell.example.com' }));
    const again = await app().request('/internal/accounts/4/sources', call('POST', { url: 'https://tidewell.example.com/' }));
    expect(await again.json()).toEqual({ error: 'That website is already added.' });
    expect((await app().request('/internal/accounts/4/sources', call('POST', { url: 'not a url' }))).status).toBe(422);
    expect((await app().request('/internal/accounts/4/sources', call('POST', { url: 'file:///etc/passwd' }))).status).toBe(422);
  });

  it('stores an uploaded file until it is read and refuses other types', async () => {
    await app().request('/internal/accounts/4/connect', call('POST', connect));
    const added = await app().request('/internal/accounts/4/sources', upload('Returns policy.pdf', '%PDF-1.4 hello'));
    expect(added.status).toBe(201);
    const row = (await db.query("select file_name, file_type, file_data from agent.knowledge_sources where kind = 'file'")).rows[0];
    expect(row).toMatchObject({ file_name: 'Returns policy.pdf', file_type: 'application/pdf' });
    expect(row.file_data.toString()).toBe('%PDF-1.4 hello');

    const refused = await app().request('/internal/accounts/4/sources', upload('virus.exe', 'MZ'));
    expect(refused.status).toBe(422);
  });

  it('removes a source and syncs, and reads one again on request', async () => {
    await app().request('/internal/accounts/4/connect', call('POST', connect));
    const added = await app().request('/internal/accounts/4/sources', call('POST', { url: 'https://tidewell.example.com' }));
    const { source } = (await added.json()) as { source: { id: number } };
    await db.query("update agent.knowledge_sources set status = 'failed'");

    expect((await app().request(`/internal/accounts/4/sources/${source.id}/read`, call('POST'))).status).toBe(200);
    expect(queued.reads).toEqual([source.id, source.id]);
    expect(queued.readKinds).toEqual(['website', 'website']);
    expect((await db.query('select status from agent.knowledge_sources')).rows[0].status).toBe('reading');

    expect((await app().request(`/internal/accounts/5/sources/${source.id}`, call('DELETE'))).status).toBe(404);
    expect((await app().request(`/internal/accounts/4/sources/${source.id}`, call('DELETE'))).status).toBe(200);
    expect(queued.syncs).toHaveLength(1);
    expect((await db.query('select count(*)::int as n from agent.knowledge_sources')).rows[0].n).toBe(0);
  });
});

describe('phase 2 routes', () => {
  const connected = async () => {
    await app().request('/internal/accounts/4/connect', call('POST', connect));
    return Number((await db.query('select id from agent.teams where account_id = 4')).rows[0].id);
  };

  it('keeps Auto locked until a replay test passes', async () => {
    const teamId = await connected();
    const refused = await app().request('/internal/accounts/4', call('PUT', { mode: 'auto', inbox_ids: [] }));
    expect(refused.status).toBe(422);
    expect(((await refused.json()) as { error: string }).error).toContain('replay test of at least 10');

    await db.query("insert into agent.eval_runs (team_id, status, cases, passed) values ($1, 'done', 20, 17)", [teamId]);
    const low = await app().request('/internal/accounts/4', call('PUT', { mode: 'auto', inbox_ids: [] }));
    expect(((await low.json()) as { error: string }).error).toBe('The last replay test passed 17 of 20. Auto needs 90%.');

    await db.query("insert into agent.eval_runs (team_id, status, cases, passed) values ($1, 'done', 20, 19)", [teamId]);
    const allowed = await app().request('/internal/accounts/4', call('PUT', { mode: 'auto', inbox_ids: [3] }));
    expect(await allowed.json()).toMatchObject({ connected: true, mode: 'auto', inbox_ids: [3], inboxes: [{ inbox_id: 3, mode: 'auto', audience: 'everyone' }] });
  });

  it('reports usage this month, the last 30 days and the cap', async () => {
    const teamId = await connected();
    await db.query("insert into agent.runs (team_id, conversation_id, status, cost_usd) values ($1, 55, 'done', 0.25)", [teamId]);
    await db.query(
      `insert into agent.drafts (team_id, conversation_id, reply, status, sent_content, sent_by) values
        ($1, 55, 'Hi there', 'sent', 'Hi there', 'person'), ($1, 56, 'Hi', 'sent', 'Hello, edited', 'person'),
        ($1, 57, 'Yes', 'sent', 'Yes', 'magpie'), ($1, 58, 'No', 'discarded', null, null)`,
      [teamId],
    );
    await db.query(
      `insert into agent.conversations (team_id, conversation_id, auto_replies, resolved_at) values ($1, 57, 1, now()), ($1, 55, 0, now())`,
      [teamId],
    );
    expect((await app().request('/internal/accounts/4/cap', call('PUT', { monthly_cap_usd: 20 }))).status).toBe(200);

    const body = (await (await app().request('/internal/accounts/4/summary', call('GET'))).json()) as Record<string, any>;
    expect(body.month).toEqual({ cost_usd: 0.25, cap_usd: 20, cap_reached: false });
    expect(body.last_30_days).toMatchObject({ drafts: 4, sentAsIs: 1, sentEdited: 1, autoSent: 1, discarded: 1, resolved: 2, solvedByMagpie: 1 });
    expect(body.auto).toMatchObject({ allowed: false, paused: false });
  });

  it('lists runs with their steps for the Traces page, and only the team’s own', async () => {
    const teamId = await connected();
    const run = (await db.query("insert into agent.runs (team_id, conversation_id, status, cost_usd) values ($1, 55, 'done', 0.004) returning id", [teamId])).rows[0].id;
    await db.query("insert into agent.run_steps (run_id, name, output, duration_ms) values ($1, 'brain', '{\"reply\":\"Hi\"}', 900)", [run]);

    const list = (await (await app().request('/internal/accounts/4/runs', call('GET'))).json()) as { runs: Array<{ id: number }> };
    expect(list.runs.map(row => row.id)).toEqual([Number(run)]);
    const detail = (await (await app().request(`/internal/accounts/4/runs/${run}`, call('GET'))).json()) as { steps: Array<{ name: string }> };
    expect(detail.steps).toMatchObject([{ name: 'brain', output: { reply: 'Hi' }, durationMs: 900 }]);
    expect((await app().request(`/internal/accounts/9/runs/${run}`, call('GET'))).status).toBe(404);
  });

  it('starts one replay test at a time', async () => {
    await connected();
    const first = await app().request('/internal/accounts/4/tests', call('POST'));
    expect(first.status).toBe(201);
    expect(queued.replays).toHaveLength(1);
    const second = await app().request('/internal/accounts/4/tests', call('POST'));
    expect(((await second.json()) as { error: string }).error).toBe('A replay test is already running.');
  });
});

describe('imports', () => {
  const post = (body: unknown) => app().request('/internal/accounts/4/sources', call('POST', body));
  const signIn = async (provider: string) => {
    const teamId = (await db.query('select id from agent.teams limit 1')).rows[0].id;
    await db.query("insert into agent.connections (team_id, provider, status, access_token_enc, connected_at) values ($1, $2, 'connected', $3, now())", [
      teamId,
      provider,
      encrypt('token', ENCRYPTION_KEY),
    ]);
  };
  beforeEach(async () => {
    await app().request('/internal/accounts/4/connect', call('POST', connect));
  });

  it('adds a Zendesk import with a normalized address and queues a read', async () => {
    const added = await post({ kind: 'zendesk', url: 'https://help.example.com/hc/en-us/' });
    expect(added.status).toBe(201);
    const { source } = (await added.json()) as { source: Record<string, unknown> };
    expect(source).toMatchObject({ kind: 'zendesk', name: 'https://help.example.com', provider: null, status: 'reading' });
    expect(queued.reads).toEqual([source.id]);
    expect(queued.readKinds).toEqual(['zendesk']);
    expect((await app().request(`/internal/accounts/4/sources/${source.id}/read`, call('POST'))).status).toBe(200);
    expect(queued.readKinds).toEqual(['zendesk', 'zendesk']);
    const again = await post({ kind: 'zendesk', url: 'https://help.example.com/hc/en-us' });
    expect(again.status).toBe(422);
    expect(await again.json()).toEqual({ error: 'Zendesk is already imported.' });
  });

  it('refuses a bad Zendesk address', async () => {
    const bad = await post({ kind: 'zendesk', url: 'nonsense' });
    expect(bad.status).toBe(422);
    expect(await bad.json()).toEqual({ error: 'Enter your help center address, like https://help.example.com' });
  });

  it('asks to sign in first for a signed-in kind', async () => {
    const refused = await post({ kind: 'intercom' });
    expect(refused.status).toBe(422);
    expect(await refused.json()).toEqual({ error: 'Sign in to Intercom first.' });
    expect((await post({ kind: 'confluence', settings: { spaceKeys: ['A'] } })).status).toBe(422);
  });

  it('adds Intercom and Shopify once signed in, with the provider named', async () => {
    await signIn('intercom');
    const added = await post({ kind: 'intercom' });
    expect(added.status).toBe(201);
    expect(((await added.json()) as { source: unknown }).source).toMatchObject({ name: 'Intercom', provider: 'intercom', found: null, settings: {} });
    expect(await (await post({ kind: 'intercom' })).json()).toEqual({ error: 'Intercom is already imported.' });
  });

  it('needs picks for Notion and Confluence', async () => {
    await signIn('notion');
    await signIn('atlassian');
    expect(await (await post({ kind: 'notion' })).json()).toEqual({ error: 'Pick at least one page.' });
    expect(await (await post({ kind: 'notion', settings: { pageIds: [] } })).json()).toEqual({ error: 'Pick at least one page.' });
    expect(await (await post({ kind: 'confluence', settings: {} })).json()).toEqual({ error: 'Pick at least one space.' });
    const added = await post({ kind: 'confluence', settings: { spaceKeys: ['DOCS'] } });
    expect(added.status).toBe(201);
    expect(((await added.json()) as { source: unknown }).source).toMatchObject({ name: 'Confluence', provider: 'atlassian', settings: { spaceKeys: ['DOCS'] } });
  });

  it('lists choices, and answers 409 without a sign-in, 404 without a chooser, 502 on a provider failure', async () => {
    const get = (kind: string) => app().request(`/internal/accounts/4/imports/${kind}/choices`, call('GET'));
    expect((await get('zendesk')).status).toBe(404);
    expect((await get('nope')).status).toBe(404);
    const unsigned = await get('notion');
    expect(unsigned.status).toBe(409);
    expect(await unsigned.json()).toEqual({ error: 'Sign in to Notion first.' });

    await signIn('notion');
    choosers = { notion: async () => [{ id: 'p1', title: 'Returns', parent: 'Handbook' }] };
    const ok = await get('notion');
    expect(await ok.json()).toEqual({ choices: [{ id: 'p1', title: 'Returns', parent: 'Handbook' }] });

    choosers = { notion: async () => Promise.reject(new SignInLostError('x')) };
    expect((await get('notion')).status).toBe(409);
    choosers = { notion: async () => Promise.reject(new Error('socket hang up at 10.0.0.1')) };
    const broken = await get('notion');
    expect(broken.status).toBe(502);
    expect(JSON.stringify(await broken.json())).not.toContain('10.0.0.1');
  });

  it('changes picks, queues a read, and refuses empty picks', async () => {
    await signIn('notion');
    const added = await post({ kind: 'notion', settings: { pageIds: ['a'] } });
    const { source } = (await added.json()) as { source: { id: number } };
    queued.reads = [];
    queued.readKinds = [];
    await db.query("update agent.knowledge_sources set status = 'ready'");
    const patch = (body: unknown, id = source.id) => app().request(`/internal/accounts/4/sources/${id}/settings`, call('PATCH', body));
    const changed = await patch({ pageIds: ['a', 'b'] });
    expect(changed.status).toBe(200);
    expect(((await changed.json()) as { source: unknown }).source).toMatchObject({ settings: { pageIds: ['a', 'b'] }, status: 'reading' });
    expect(queued.reads).toEqual([source.id]);
    expect(queued.readKinds).toEqual(['notion']);
    const empty = await patch({ pageIds: [] });
    expect(empty.status).toBe(422);
    expect(await empty.json()).toEqual({ error: 'Pick at least one page.' });
    expect((await patch({ pageIds: ['a'] }, 999)).status).toBe(404);
  });

  it('keeps only the picks that belong to the kind', async () => {
    await signIn('notion');
    await signIn('atlassian');
    await post({ kind: 'notion', settings: { pageIds: ['a'], spaceKeys: ['X'] } });
    await post({ kind: 'confluence', settings: { pageIds: ['a'], spaceKeys: ['X'] } });
    const rows = (await db.query('select kind, settings from agent.knowledge_sources order by kind')).rows;
    expect(rows).toEqual([
      { kind: 'confluence', settings: { spaceKeys: ['X'] } },
      { kind: 'notion', settings: { pageIds: ['a'] } },
    ]);
    const id = (await db.query("select id from agent.knowledge_sources where kind = 'notion'")).rows[0].id;
    await app().request(`/internal/accounts/4/sources/${id}/settings`, call('PATCH', { pageIds: ['b'], spaceKeys: ['Y'] }));
    expect((await db.query('select settings from agent.knowledge_sources where id = $1', [id])).rows[0].settings).toEqual({ pageIds: ['b'] });
  });

  it('refuses picks on an import with nothing to pick, and on sources that are not imports or not this team', async () => {
    const patch = (id: number, body: unknown, account = 4) => app().request(`/internal/accounts/${account}/sources/${id}/settings`, call('PATCH', body));
    const zendesk = (await (await post({ kind: 'zendesk', url: 'https://help.example.com' })).json()) as { source: { id: number } };
    expect((await patch(zendesk.source.id, { pageIds: ['a'] })).status).toBe(422);
    const website = (await (await post({ url: 'https://tidewell.example.com' })).json()) as { source: { id: number } };
    expect((await patch(website.source.id, { pageIds: ['a'] })).status).toBe(404);
    await app().request('/internal/accounts/5/connect', call('POST', { ...connect, bot_id: 8 }));
    expect((await patch(zendesk.source.id, { pageIds: ['a'] }, 5)).status).toBe(404);
  });

  it('refuses more than 200 picks', async () => {
    await signIn('notion');
    const many = Array.from({ length: 201 }, (_, i) => `p${i}`);
    expect((await post({ kind: 'notion', settings: { pageIds: many } })).status).toBe(422);
    const added = (await (await post({ kind: 'notion', settings: { pageIds: ['a'] } })).json()) as { source: { id: number } };
    expect((await app().request(`/internal/accounts/4/sources/${added.source.id}/settings`, call('PATCH', { pageIds: many }))).status).toBe(422);
  });
});
