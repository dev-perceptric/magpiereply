import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { addSnippet, MAX_SNIPPETS, gapsIn, recordGap, savePortals } from '../src/content.js';
import type { Db } from '../src/db.js';
import { createTestTeam, freshDb, internalApp, internalCall } from './helpers.js';

const ACCOUNT = 42;
const base = `/internal/accounts/${ACCOUNT}`;

let db: Db;
let teamId: number;
let syncs: number[];
let app: ReturnType<typeof internalApp>;
const call = (method: string, path: string, body?: unknown) => app.request(`${base}${path}`, internalCall(method, body));

beforeEach(async () => {
  db ??= await freshDb();
  await db.query('truncate agent.teams restart identity cascade');
  teamId = (await createTestTeam(db, { accountId: ACCOUNT })).teamId;
  syncs = [];
  app = internalApp(db, { enqueueSync: async id => void syncs.push(id) });
});

afterAll(async () => {
  await db?.end();
});

const SNIPPET = { title: 'Crypto', body: 'Card only.' };

describe('snippets', () => {
  it('POST /snippets adds a source and queues a sync', async () => {
    const res = await call('POST', '/snippets', SNIPPET);
    expect(res.status).toBe(201);
    const { source } = await res.json();
    expect(source).toMatchObject({ kind: 'snippet', name: 'Crypto', title: 'Crypto', use_for_magpie: true, status: 'ready' });
    expect(syncs).toEqual([teamId]);
  });

  it('POST /snippets with gap_id closes the gap', async () => {
    await recordGap(db, teamId, { conversationId: 7, runId: 1, question: 'Crypto?' });
    const gapId = (await gapsIn(db, teamId, 7))[0]!.id;
    const res = await call('POST', '/snippets', { ...SNIPPET, gap_id: gapId });
    expect(res.status).toBe(201);
    expect(await gapsIn(db, teamId, 7)).toEqual([]);
  });

  it('POST /snippets answers 422 with the limit sentences', async () => {
    for (const body of [{ title: '', body: 'x' }, { title: 'x', body: '  ' }, { title: 'x'.repeat(121), body: 'x' }]) {
      const res = await call('POST', '/snippets', body);
      expect(res.status).toBe(422);
      expect(await res.json()).toEqual({ error: 'A snippet needs a title and some text.' });
    }
    const long = await call('POST', '/snippets', { title: 'x', body: 'x'.repeat(5001) });
    expect(long.status).toBe(422);
    expect(await long.json()).toEqual({ error: 'Snippets can be 5,000 characters at most.' });
    expect(syncs).toEqual([]);
  });

  it('POST /snippets answers 409 at 200 snippets', async () => {
    for (let n = 0; n < MAX_SNIPPETS; n += 1) await addSnippet(db, teamId, { title: `s${n}`, body: 'b' });
    const res = await call('POST', '/snippets', SNIPPET);
    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({ error: 'You can keep 200 snippets. Delete one to add another.' });
  });

  it('PUT /snippets/:id edits and queues a sync; others get 404', async () => {
    const { source } = await (await call('POST', '/snippets', SNIPPET)).json();
    syncs = [];
    const res = await call('PUT', `/snippets/${source.id}`, { title: 'Bitcoin', body: 'No.' });
    expect(res.status).toBe(200);
    expect((await res.json()).source.title).toBe('Bitcoin');
    expect(syncs).toEqual([teamId]);
    expect((await call('PUT', '/snippets/9999', SNIPPET)).status).toBe(404);
    expect((await call('PUT', `/snippets/${source.id}`, { title: '', body: 'x' })).status).toBe(422);
  });
});

describe('sources and portals', () => {
  it('PATCH /sources switches a source off and queues a sync', async () => {
    const { source } = await (await call('POST', '/snippets', SNIPPET)).json();
    syncs = [];
    const res = await call('PATCH', `/sources/${source.id}`, { use_for_magpie: false });
    expect(res.status).toBe(200);
    expect((await res.json()).source.use_for_magpie).toBe(false);
    expect(syncs).toEqual([teamId]);
    expect((await call('PATCH', '/sources/9999', { use_for_magpie: false })).status).toBe(404);
    expect((await call('PATCH', `/sources/${source.id}`, { use_for_magpie: 'no' })).status).toBe(422);
  });

  it('GET /sources returns title, the switch and portals', async () => {
    await call('POST', '/snippets', SNIPPET);
    await savePortals(db, teamId, [{ slug: 'help', name: 'Help', articles: 3 }]);
    const body = await (await call('GET', '/sources')).json();
    expect(body.sources[0]).toMatchObject({ title: 'Crypto', use_for_magpie: true });
    expect(body.portals).toEqual([{ slug: 'help', name: 'Help', articles: 3, use_for_magpie: true }]);
  });

  it('GET /sources carries the body of snippets and of nothing else', async () => {
    await call('POST', '/snippets', SNIPPET);
    await call('POST', '/snippets', { title: 'Refunds', body: 'Thirty days.' });
    await db.query("insert into agent.knowledge_sources (team_id, kind, url, status) values ($1, 'website', 'https://a.example', 'ready')", [teamId]);
    const { sources } = await (await call('GET', '/sources')).json();
    expect(sources.map((s: { body?: string }) => s.body)).toEqual(['Card only.', 'Thirty days.', undefined]);
    expect('body' in sources[2]).toBe(false);
  });

  it('PUT /portals/:slug switches a help center and queues a sync', async () => {
    await savePortals(db, teamId, [{ slug: 'help', name: 'Help', articles: 3 }]);
    const res = await call('PUT', '/portals/help', { use_for_magpie: false });
    expect(res.status).toBe(200);
    expect((await res.json()).portals).toEqual([{ slug: 'help', name: 'Help', articles: 3, use_for_magpie: false }]);
    expect(syncs).toEqual([teamId]);
    expect((await call('PUT', '/portals/nope', { use_for_magpie: false })).status).toBe(404);
  });
});

describe('gaps', () => {
  it("lists a conversation's gaps in snake case", async () => {
    await recordGap(db, teamId, { conversationId: 7, runId: 1, question: 'Crypto?' });
    const { gaps } = await (await call('GET', '/conversations/7/gaps')).json();
    expect(gaps).toEqual([{ id: expect.any(Number), question: 'Crypto?', answer: null, suggested_by: null, voice_agent_id: null }]);
  });

  it('dismissing hides it', async () => {
    await recordGap(db, teamId, { conversationId: 7, runId: 1, question: 'Crypto?' });
    const id = (await gapsIn(db, teamId, 7))[0]!.id;
    expect((await call('POST', `/conversations/7/gaps/${id}/dismiss`)).status).toBe(204);
    expect(await gapsIn(db, teamId, 7)).toEqual([]);
  });

  it('a gap from another team answers 404', async () => {
    const other = (await createTestTeam(db, { accountId: 99 })).teamId;
    await recordGap(db, other, { conversationId: 7, runId: 1, question: 'Crypto?' });
    const id = (await gapsIn(db, other, 7))[0]!.id;
    expect((await call('POST', `/conversations/7/gaps/${id}/dismiss`)).status).toBe(404);
    expect(await gapsIn(db, other, 7)).toHaveLength(1);
  });
});
