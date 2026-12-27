import { NO_DRAFTING, QUIET_APP } from './helpers.js';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import type { AppArticle, AppClient, AppPortal } from '../src/chatwoot.js';
import type { BrainArticle, BrainClient } from '../src/brain.js';
import { addSnippet, listPortals, MAX_SNIPPETS, setPortalUse, setSourceUse, updateSnippet } from '../src/content.js';
import type { Db } from '../src/db.js';
import { syncTeam } from '../src/jobs/sync-knowledge.js';
import { listActiveTeams } from '../src/repo.js';
import { addWebsite, listDocuments, listSources, saveRead } from '../src/sources.js';
import { createTestTeam, ENCRYPTION_KEY, freshDb } from './helpers.js';

let db: Db;
let teamId: number;

beforeEach(async () => {
  db ??= await freshDb();
  await db.query('truncate agent.teams restart identity cascade');
  teamId = (await createTestTeam(db)).teamId;
});

afterAll(async () => {
  await db?.end();
});

const article = (id: number): AppArticle => ({ id, slug: `a-${id}`, title: `Article ${id}`, content: `Body of ${id}`, status: 'published', updated_at: 1 });
const portal = (slug: string, name: string): AppPortal => ({ id: 1, slug, name, custom_domain: null, archived: false });

function fakeApp(portals: AppPortal[], pages: Record<string, AppArticle[]>): AppClient {
  return {
    getConversation: async () => ({ id: 1, meta: {} }),
    listMessages: async () => [],
    createPrivateNote: async () => undefined,
    openConversation: async () => undefined,
    sendReply: async () => undefined,
    sendVerificationEmail: async () => undefined,
    setConversationAttributes: async () => undefined,
    listConversationLabels: async () => [],
    setConversationLabels: async () => undefined,
    getContact: async () => ({ id: 9 }),
    getCompany: async () => ({ id: 1 }),
    listPortals: async () => portals,
    listPublishedArticles: async (_account, slug, page) => (page === 1 ? (pages[slug] ?? []) : []),
    listTeams: async () => [],
    assignTeam: async () => undefined,
    ...QUIET_APP,
    setPriority: async () => undefined,
  };
}

function setup(app: AppClient) {
  const sent: BrainArticle[][] = [];
  const brain: BrainClient = {
    runTurn: async () => {
      throw new Error('not used');
    },
    grade: async () => ({ verdict: 'same', reason: '', cost_usd: '0' }),
    detect: async () => ({ values: {}, cost_usd: '0' }),
    ...NO_DRAFTING,
    putKnowledge: async (_team, articles) => {
      sent.push(articles);
      return { articles: articles.length, pieces: articles.length };
    },
  };
  const deps = { db, encryptionKey: ENCRYPTION_KEY, appClientFor: () => app, brain, publicAppUrl: 'https://app.example.com', recheckAnswers: async () => undefined, refreshVoice: async () => undefined };
  const sync = async () => syncTeam(deps, (await listActiveTeams(db))[0]!);
  return { sent, sync };
}

describe('snippets', () => {
  it('a snippet is a ready source with one document', async () => {
    const snippet = await addSnippet(db, teamId, { title: 'Refund window', body: '30 days from delivery.' });
    if (snippet === 'full') throw new Error('full');
    expect(snippet).toMatchObject({ kind: 'snippet', title: 'Refund window', status: 'ready', useForMagpie: true, pages: 1 });
    expect(await listDocuments(db, teamId)).toContainEqual(expect.objectContaining({ title: 'Refund window', body: '30 days from delivery.', url: null }));
  });

  it('the 201st snippet answers full', async () => {
    await db.query(
      `insert into agent.knowledge_sources (team_id, kind, title, status) select $1, 'snippet', 'S' || n, 'ready' from generate_series(1, $2) n`,
      [teamId, MAX_SNIPPETS],
    );
    expect(await addSnippet(db, teamId, { title: 'One more', body: 'x' })).toBe('full');
  });

  it('updating a snippet replaces its document and answers null for another team', async () => {
    const snippet = await addSnippet(db, teamId, { title: 'Hours', body: '9 to 5' });
    if (snippet === 'full') throw new Error('full');
    const updated = await updateSnippet(db, teamId, snippet.id, { title: 'Opening hours', body: '9 to 6' });
    expect(updated).toMatchObject({ id: snippet.id, title: 'Opening hours' });
    const docs = await listDocuments(db, teamId);
    expect(docs.map(doc => [doc.title, doc.body])).toEqual([['Opening hours', '9 to 6']]);
    expect(await updateSnippet(db, teamId + 100, snippet.id, { title: 'x', body: 'y' })).toBeNull();
  });

  it('updating a snippet changes the knowledge hash so the next sync sends it', async () => {
    const snippet = await addSnippet(db, teamId, { title: 'Hours', body: '9 to 5' });
    if (snippet === 'full') throw new Error('full');
    const { sent, sync } = setup(fakeApp([], {}));
    await sync();
    expect((await sync()).changed).toBe(false);
    await updateSnippet(db, teamId, snippet.id, { title: 'Hours', body: '9 to 6' });
    expect((await sync()).changed).toBe(true);
    expect(sent).toHaveLength(2);
  });
});

describe('use for Magpie', () => {
  it('sync leaves out sources and portals switched off', async () => {
    const website = (await addWebsite(db, teamId, 'https://shop.example.com/'))!;
    await saveRead(db, website.id, [{ url: 'https://shop.example.com/r', title: 'Returns', body: 'Returns.' }]);
    const snippet = await addSnippet(db, teamId, { title: 'Hours', body: '9 to 5' });
    if (snippet === 'full') throw new Error('full');
    const app = fakeApp([portal('docs', 'Docs'), portal('old', 'Old')], { docs: [article(1), article(2)], old: [article(3)] });
    const { sent, sync } = setup(app);
    await sync();
    await setSourceUse(db, teamId, website.id, false);
    await setPortalUse(db, teamId, 'old', false);
    await sync();

    expect(sent[1]!.map(row => row.id).sort()).toEqual(['1', '2', `snippet-${snippet.id}`]);
    expect(await listPortals(db, teamId)).toEqual([
      { slug: 'docs', name: 'Docs', articles: 2, useForMagpie: true },
      { slug: 'old', name: 'Old', articles: 1, useForMagpie: false },
    ]);
  });

  it('answers null or false for another team and keeps the switch after a sync', async () => {
    const snippet = await addSnippet(db, teamId, { title: 'Hours', body: '9 to 5' });
    if (snippet === 'full') throw new Error('full');
    expect(await setSourceUse(db, teamId + 100, snippet.id, false)).toBeNull();
    expect(await setSourceUse(db, teamId, snippet.id, false)).toMatchObject({ useForMagpie: false });
    expect((await listSources(db, teamId))[0]!.useForMagpie).toBe(false);
    expect(await setPortalUse(db, teamId, 'nope', false)).toBe(false);
  });
});
