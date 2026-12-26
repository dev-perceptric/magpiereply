import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import type { Db } from '../src/db.js';
import { addFile, addImport, addWebsite, findSource, isImportKind, saveRead, setImportSettings, sourcesDueForRead } from '../src/sources.js';
import { IMPORT_READ_QUEUE, READ_QUEUE, readQueueFor } from '../src/queue.js';
import { newDraft } from '../src/voice/settings.js';
import { createAgent } from '../src/voice/store.js';
import { createTestTeam, freshDb } from './helpers.js';

let db: Db;
let teamId: number;

beforeEach(async () => {
  db ??= await freshDb();
  await db.query('truncate agent.teams restart identity cascade');
  ({ teamId } = await createTestTeam(db));
});

afterAll(async () => {
  await db?.end();
});

describe('import sources', () => {
  it('adds one import per kind per team', async () => {
    expect(await addImport(db, teamId, 'notion', { settings: { pageIds: ['p1'] } })).toMatchObject({
      kind: 'notion',
      settings: { pageIds: ['p1'] },
      status: 'reading',
    });
    expect(await addImport(db, teamId, 'notion', {})).toBeNull();
    expect(await addImport(db, teamId, 'shopify', {})).not.toBeNull();
  });

  it('a Zendesk import needs its address', async () => {
    await expect(addImport(db, teamId, 'zendesk', {})).rejects.toThrow();
    expect(await addImport(db, teamId, 'zendesk', { url: 'https://help.example.com' })).toMatchObject({ url: 'https://help.example.com' });
  });

  it('recognizes import kinds', () => {
    expect(isImportKind('confluence')).toBe(true);
    expect(isImportKind('website')).toBe(false);
  });

  it('changes the settings of an import, only for its own team', async () => {
    const source = (await addImport(db, teamId, 'confluence', { settings: { spaceKeys: ['A'] } }))!;
    expect(await setImportSettings(db, teamId, source.id, { spaceKeys: ['B'] })).toMatchObject({ settings: { spaceKeys: ['B'] } });
    expect(await setImportSettings(db, teamId + 1, source.id, { spaceKeys: ['C'] })).toBeNull();
  });

  it('saveRead keeps the full count', async () => {
    const source = (await addImport(db, teamId, 'shopify', {}))!;
    await saveRead(db, source.id, [{ url: null, title: 'Mug', body: 'x'.repeat(100) }], 812);
    expect(await findSource(db, source.id)).toMatchObject({ pages: 1, found: 812, status: 'ready' });
  });

  it('saveRead counts the pages when nothing more was found', async () => {
    const website = (await addWebsite(db, teamId, 'https://a.example.com'))!;
    await saveRead(db, website.id, [{ url: null, title: 'A', body: 'x'.repeat(100) }]);
    expect(await findSource(db, website.id)).toMatchObject({ pages: 1, found: 1 });
  });

  it('imports and websites are due after 20 hours, files and snippets never', async () => {
    const website = (await addWebsite(db, teamId, 'https://a.example.com'))!;
    const file = await addFile(db, teamId, { name: 'a.pdf', type: 'application/pdf', data: Buffer.from('x') });
    const shopify = (await addImport(db, teamId, 'shopify', {}))!;
    const notion = (await addImport(db, teamId, 'notion', {}))!;
    await db.query("update agent.knowledge_sources set read_at = now() - interval '21 hours' where id = any($1)", [[website.id, file.id, shopify.id]]);
    await db.query("update agent.knowledge_sources set read_at = now() - interval '1 hour' where id = $1", [notion.id]);

    const due = await sourcesDueForRead(db);
    expect(due.map(source => source.id).sort()).toEqual([website.id, shopify.id].sort());
    expect(due.find(source => source.id === shopify.id)?.kind).toBe('shopify');
  });

  it('keeps reading daily for a phone agent while chat is off', async () => {
    await addWebsite(db, teamId, 'https://example.com/');
    await db.query("update agent.teams set mode = 'off'");
    expect(await sourcesDueForRead(db)).toEqual([]);
    const agent = await createAgent(db, teamId, newDraft({ name: 'Riley', business: 'Acme', job: 'support' }));
    expect(await sourcesDueForRead(db)).toEqual([]);
    await db.query('update agent.voice_agents set live = draft where id = $1', [agent.id]);
    expect(await sourcesDueForRead(db)).toHaveLength(1);
  });
});

describe('readQueueFor', () => {
  it('sends imports to their own queue and websites and files to the read queue', () => {
    for (const kind of ['shopify', 'zendesk', 'intercom', 'notion', 'confluence']) expect(readQueueFor(kind)).toBe(IMPORT_READ_QUEUE);
    for (const kind of ['website', 'file']) expect(readQueueFor(kind)).toBe(READ_QUEUE);
  });
});
