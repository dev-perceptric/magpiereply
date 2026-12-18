import { afterAll, afterEach, beforeEach, describe, expect, it } from 'vitest';
import { encrypt } from '../src/crypto.js';
import type { Db } from '../src/db.js';
import { IMPORT_READERS } from '../src/imports/index.js';
import { ImportError, SignInLostError, type ImportContext, type ImportedPage, type ImportReader } from '../src/imports/types.js';
import { readSource, type ReadDeps } from '../src/jobs/read-source.js';
import { ReaderError, type ReaderClient, type ReaderPage } from '../src/reader.js';
import { addFile, addImport, addWebsite, findSource, listDocuments, saveRead, type ImportKind } from '../src/sources.js';
import { createTestTeam, ENCRYPTION_KEY, freshDb } from './helpers.js';

let db: Db;
const LONG = 'We ship to Canada in five business days, with tracking on every order and free returns.';

function fakeReader(result: ReaderPage[] | Error) {
  const calls: string[] = [];
  const reader: ReaderClient = {
    readWebsite: async url => {
      calls.push(`website ${url}`);
      if (result instanceof Error) throw result;
      return result;
    },
    readFile: async file => {
      calls.push(`file ${file.name} ${file.data.toString()}`);
      if (result instanceof Error) throw result;
      return result;
    },
    htmlToMarkdown: async () => new Map(),
  };
  return { reader, calls };
}

function deps(reader: ReaderClient, extra: Partial<ReadDeps> = {}): ReadDeps {
  return {
    db,
    reader,
    syncTeam: async () => undefined,
    apps: { db, encryptionKey: ENCRYPTION_KEY, publicUrl: 'https://agent.example.com', env: {} },
    ...extra,
  };
}

beforeEach(async () => {
  db ??= await freshDb();
  await db.query('truncate agent.teams restart identity cascade');
});

afterAll(async () => {
  await db?.end();
});

describe('readSource', () => {
  it('saves the pages of a website, drops near-empty ones and asks for a sync', async () => {
    const { teamId } = await createTestTeam(db);
    const website = (await addWebsite(db, teamId, 'https://shop.example.com/'))!;
    const { reader, calls } = fakeReader([
      { url: 'https://shop.example.com/shipping', title: 'Shipping', markdown: LONG },
      { url: 'https://shop.example.com/login', title: 'Log in', markdown: 'Log in' },
    ]);
    const synced: number[] = [];

    await readSource(deps(reader, { syncTeam: async id => void synced.push(id) }), website.id, false);

    expect(calls).toEqual(['website https://shop.example.com/']);
    expect(await findSource(db, website.id)).toMatchObject({ status: 'ready', pages: 1, error: null });
    expect((await listDocuments(db, teamId)).map(page => page.title)).toEqual(['Shipping']);
    expect(synced).toEqual([teamId]);
  });

  it('reads a file once and forgets its bytes', async () => {
    const { teamId } = await createTestTeam(db);
    const file = await addFile(db, teamId, { name: 'Shipping.pdf', type: 'application/pdf', data: Buffer.from('%PDF') });
    const { reader, calls } = fakeReader([{ url: null, title: 'Shipping', markdown: LONG }]);

    await readSource(deps(reader), file.id, false);
    await readSource(deps(reader), file.id, false);

    expect(calls).toEqual(['file Shipping.pdf %PDF']);
    expect((await db.query('select file_data from agent.knowledge_sources')).rows[0].file_data).toBeNull();
  });

  it('shows a problem the team can fix, without retrying', async () => {
    const { teamId } = await createTestTeam(db);
    const website = (await addWebsite(db, teamId, 'http://10.0.0.1/'))!;
    const { reader } = fakeReader(new ReaderError("That address isn't a public website.", 422));

    await readSource(deps(reader), website.id, false);

    expect(await findSource(db, website.id)).toMatchObject({ status: 'failed', error: "That address isn't a public website." });
  });

  it('retries a reader outage, and keeps the last good pages when it gives up', async () => {
    const { teamId } = await createTestTeam(db);
    const website = (await addWebsite(db, teamId, 'https://shop.example.com/'))!;
    const good = fakeReader([{ url: 'https://shop.example.com/shipping', title: 'Shipping', markdown: LONG }]);
    await readSource(deps(good.reader), website.id, false);
    const down = fakeReader(new ReaderError('The reader answered 503.', 503));

    await expect(readSource(deps(down.reader), website.id, false)).rejects.toThrow('503');
    expect((await findSource(db, website.id))!.status).toBe('ready');
    await expect(readSource(deps(down.reader), website.id, true)).rejects.toThrow('503');

    expect(await findSource(db, website.id)).toMatchObject({ status: 'failed', error: "Couldn't read this right now. Try again later." });
    expect((await listDocuments(db, teamId)).map(page => page.title)).toEqual(['Shipping']);
  });
});

const realReaders = { ...IMPORT_READERS };

function page(n: number, overrides: Partial<ImportedPage> = {}): ImportedPage {
  return {
    id: `p${n}`,
    url: `https://shop.example.com/products/item-${n}`,
    title: `Item ${n}`,
    body: `${LONG} Item number ${n}.`,
    updatedAt: new Date(Date.UTC(2026, 0, 1) + n * 60_000).toISOString(),
    ...overrides,
  };
}

// Swaps in a reader for one kind and records the context it was given.
function fakeImport(kind: ImportKind, result: ImportedPage[] | Error) {
  const contexts: ImportContext[] = [];
  const reader: ImportReader = async context => {
    contexts.push(context);
    if (result instanceof Error) throw result;
    return { pages: result, found: result.length };
  };
  IMPORT_READERS[kind] = reader;
  return contexts;
}

async function connectShopify(teamId: number) {
  await db.query(
    `insert into agent.connections (team_id, provider, status, access_token_enc, site, connected_at)
     values ($1, 'shopify', 'connected', $2, 'acme.myshopify.com', now())`,
    [teamId, encrypt('shop-key', ENCRYPTION_KEY)],
  );
}

const noReader = fakeReader([]).reader;

afterEach(() => {
  for (const kind of Object.keys(IMPORT_READERS) as ImportKind[]) delete IMPORT_READERS[kind];
  Object.assign(IMPORT_READERS, realReaders);
});

describe('readSource for imports', () => {
  it('an import saves the newest 500 pages with text, the full count, and syncs the team', async () => {
    const { teamId } = await createTestTeam(db);
    await connectShopify(teamId);
    const source = (await addImport(db, teamId, 'shopify', {}))!;
    const pages = Array.from({ length: 812 }, (_, n) => page(n));
    pages.push(page(900, { body: 'Too short.' }));
    const contexts = fakeImport('shopify', pages);
    const synced: number[] = [];

    await readSource(deps(noReader, { syncTeam: async id => void synced.push(id) }), source.id, false);

    expect(contexts[0]).toMatchObject({ token: 'shop-key', site: 'acme.myshopify.com', reader: noReader });
    expect(contexts[0]!.source.id).toBe(source.id);
    // The short page is the newest, so it takes one of the 500 places and is then dropped: 499 kept, 813 found.
    expect(await findSource(db, source.id)).toMatchObject({ status: 'ready', error: null, pages: 499, found: 813 });
    const documents = await listDocuments(db, teamId);
    expect(documents.some(document => document.title === 'Item 811')).toBe(true);
    expect(documents.some(document => document.title === 'Item 0')).toBe(false);
    expect(synced).toEqual([teamId]);
  });

  it('reads Zendesk without a sign-in', async () => {
    const { teamId } = await createTestTeam(db);
    const source = (await addImport(db, teamId, 'zendesk', { url: 'https://help.example.com' }))!;
    const contexts = fakeImport('zendesk', [page(1, { title: '  ' })]);

    await readSource(deps(noReader), source.id, false);

    expect(contexts[0]).toMatchObject({ token: null, site: null });
    expect(await findSource(db, source.id)).toMatchObject({ status: 'ready', pages: 1, found: 1 });
    expect((await listDocuments(db, teamId)).map(document => document.title)).toEqual(['Untitled']);
  });

  it('nothing found keeps the last good pages', async () => {
    const { teamId } = await createTestTeam(db);
    await connectShopify(teamId);
    const source = (await addImport(db, teamId, 'shopify', {}))!;
    await saveRead(db, source.id, [1, 2, 3].map(n => ({ url: null, title: `Item ${n}`, body: LONG })));
    fakeImport('shopify', []);
    const synced: number[] = [];

    await readSource(deps(noReader, { syncTeam: async id => void synced.push(id) }), source.id, false);

    expect(await findSource(db, source.id)).toMatchObject({ status: 'failed', error: 'Nothing to import was found.', pages: 3 });
    expect(await listDocuments(db, teamId)).toHaveLength(3);
    expect(synced).toEqual([]);
  });

  it('a lost sign-in asks to sign in again and keeps the pages', async () => {
    const { teamId } = await createTestTeam(db);
    const source = (await addImport(db, teamId, 'shopify', {}))!;
    await saveRead(db, source.id, [{ url: null, title: 'Blue mug', body: LONG }]);
    const contexts = fakeImport('shopify', [page(1)]);

    await readSource(deps(noReader), source.id, false);

    expect(contexts).toEqual([]);
    expect(await findSource(db, source.id)).toMatchObject({ status: 'failed', error: 'Sign in to Shopify again.', pages: 1 });
    expect(await listDocuments(db, teamId)).toHaveLength(1);
  });

  it('names Confluence, not Atlassian, when its sign-in is lost', async () => {
    const { teamId } = await createTestTeam(db);
    const source = (await addImport(db, teamId, 'confluence', { settings: { spaceKeys: ['HELP'] } }))!;
    fakeImport('confluence', [page(1)]);

    await readSource(deps(noReader), source.id, false);

    expect(await findSource(db, source.id)).toMatchObject({ status: 'failed', error: 'Sign in to Confluence again.' });
  });

  it("says an import isn't ready when its kind has no reader", async () => {
    const { teamId } = await createTestTeam(db);
    await db.query(
      "insert into agent.connections (team_id, provider, status, access_token_enc, connected_at) values ($1, 'notion', 'connected', $2, now())",
      [teamId, encrypt('notion-key', ENCRYPTION_KEY)],
    );
    const source = (await addImport(db, teamId, 'notion', { settings: { pageIds: ['abc'] } }))!;
    delete IMPORT_READERS.notion;

    await readSource(deps(noReader), source.id, false);

    expect(await findSource(db, source.id)).toMatchObject({ status: 'failed', error: "This import isn't ready yet." });
  });

  it('a sign-in refused during a read marks the connection failed and keeps the pages', async () => {
    const { teamId } = await createTestTeam(db);
    await connectShopify(teamId);
    const source = (await addImport(db, teamId, 'shopify', {}))!;
    await saveRead(db, source.id, [{ url: null, title: 'Blue mug', body: LONG }]);
    const refused = (async () => new Response('', { status: 401 })) as typeof fetch;

    await readSource(deps(noReader, { fetch: refused }), source.id, false);

    expect(await findSource(db, source.id)).toMatchObject({ status: 'failed', error: 'Sign in to Shopify again.', pages: 1 });
    const connection = await db.query('select status, error from agent.connections where team_id = $1', [teamId]);
    expect(connection.rows).toEqual([{ status: 'failed', error: 'The sign-in expired. Connect again.' }]);
  });

  it('other ImportErrors leave the connection alone', async () => {
    const { teamId } = await createTestTeam(db);
    await connectShopify(teamId);
    const source = (await addImport(db, teamId, 'shopify', {}))!;
    fakeImport('shopify', new ImportError('Shopify refused the products query: too costly'));

    await readSource(deps(noReader), source.id, false);

    expect(await findSource(db, source.id)).toMatchObject({ status: 'failed', error: 'Shopify refused the products query: too costly' });
    expect((await db.query('select status from agent.connections')).rows).toEqual([{ status: 'connected' }]);
    expect(new SignInLostError('x')).toBeInstanceOf(ImportError);
  });

  it('an ImportError is shown on the row and not retried', async () => {
    const { teamId } = await createTestTeam(db);
    const source = (await addImport(db, teamId, 'zendesk', { url: 'https://help.example.com' }))!;
    fakeImport('zendesk', new ImportError("This help center isn't public."));

    await readSource(deps(noReader), source.id, false);

    expect(await findSource(db, source.id)).toMatchObject({ status: 'failed', error: "This help center isn't public." });
  });

  it('a 429 is retried, and the final try says to try later', async () => {
    const { teamId } = await createTestTeam(db);
    await connectShopify(teamId);
    const source = (await addImport(db, teamId, 'shopify', {}))!;
    await saveRead(db, source.id, [{ url: null, title: 'Blue mug', body: LONG }]);
    const requests: string[] = [];
    const rateLimited = (async (url: string | URL | Request) => {
      requests.push(String(url));
      return new Response('Too many requests', { status: 429 });
    }) as typeof fetch;

    await expect(readSource(deps(noReader, { fetch: rateLimited }), source.id, false)).rejects.toThrow('429');
    expect(requests[0]).toContain('acme.myshopify.com');
    expect((await findSource(db, source.id))!.status).toBe('ready');

    await expect(readSource(deps(noReader, { fetch: rateLimited }), source.id, true)).rejects.toThrow('429');
    expect(await findSource(db, source.id)).toMatchObject({ status: 'failed', error: "Couldn't read this right now. Try again later.", pages: 1 });
  });
});
