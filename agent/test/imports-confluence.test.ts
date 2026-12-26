import { describe, expect, test } from 'vitest';
import { ImportError, IMPORT_TIME_LIMIT_MS, MAX_CHOICES, SignInLostError, type ImportContext } from '../src/imports/types.js';
import { IMPORT_CHOOSERS, IMPORT_MAX_DOCUMENTS, IMPORT_READERS } from '../src/imports/index.js';
import { confluence, confluenceChooser, createConfluence, createConfluenceChooser, MAX_CONFLUENCE_PAGES } from '../src/imports/confluence.js';
import { McpError } from '../src/mcp.js';
import type { ReaderClient } from '../src/reader.js';
import type { KnowledgeSource } from '../src/sources.js';

const SITES = [
  { id: 'cloud-a', name: 'Acme', url: 'https://acme.atlassian.net', scopes: [] },
  { id: 'cloud-b', name: 'Acme Labs', url: 'https://labs.atlassian.net', scopes: [] },
];

const UPDATED = '2026-12-01T10:00:00.000Z';
const MINUTE_MS = 60_000;

const page = (id: string, extra: Record<string, unknown> = {}) => ({
  id,
  title: `Page ${id}`,
  status: 'current',
  version: { createdAt: UPDATED },
  _links: { webui: `/spaces/DOCS/pages/${id}` },
  ...extra,
});

function setup(call: (name: string, args: Record<string, unknown>) => unknown, spaceKeys?: string[]) {
  const calls: Array<{ url: string; token: string; name: string; args: Record<string, unknown> }> = [];
  const converted: Array<{ id: string; html: string }> = [];
  const reader = {
    htmlToMarkdown: async (docs: Array<{ id: string; html: string }>) => {
      converted.push(...docs);
      // Drops tags: "<p>Hi</p>" becomes "Hi"; "a < b" is left alone.
      return new Map(docs.map(d => [d.id, d.html.replace(/<[^>]+>/g, '')]));
    },
  } as unknown as ReaderClient;
  const opens: Array<{ url: string; token: string }> = [];
  // A clock the test moves forward: each tool call adds `clock.perCall` milliseconds.
  const clock = { ms: 0, perCall: 0 };
  const now = () => clock.ms;
  const open = async (url: string, token: string) => {
    opens.push({ url, token });
    return {
      listTools: async () => [],
      call: async (name: string, args: Record<string, unknown>) => {
        clock.ms += clock.perCall;
        calls.push({ url, token, name, args });
        if (name === 'getAccessibleAtlassianResources') return [{ type: 'text', text: JSON.stringify(SITES) }];
        return call(name, args);
      },
    };
  };
  const source = { id: 1, teamId: 1, kind: 'confluence', settings: { spaceKeys } } as unknown as KnowledgeSource;
  const ctx: ImportContext = { source, token: 'tok', site: null, reader, fetch };
  return { read: createConfluence(open, now), choose: createConfluenceChooser(open), ctx, calls, converted, opens, clock };
}

const gone = () => new McpError('listConfluenceContent failed: [{"type":"text","text":"404 Not Found: space not found"}]');

describe('confluence', () => {
  test('is registered as reader and chooser', () => {
    expect(IMPORT_READERS.confluence).toBe(confluence);
    expect(IMPORT_CHOOSERS.confluence).toBe(confluenceChooser);
  });

  test('Confluence reads current pages in picked spaces', async () => {
    const { read, ctx, calls, converted, opens } = setup(
      (name, args) => {
        if (name === 'listConfluenceContent' && !args.cursor) return { results: [page('101'), page('102', { status: 'archived' })], _links: { next: '/wiki/api/v2/spaces/9/pages?cursor=abc' } };
        if (name === 'listConfluenceContent') return { results: [page('103', { version: { createdAt: '2026-12-02T10:00:00.000Z' } })] };
        if (name === 'getConfluenceContent' && args.id === '101') return { ...page('101'), body: { storage: { value: '<h1>Returns</h1><p>Within 30 days.</p>' } } };
        if (name === 'getConfluenceContent') return [{ type: 'text', text: JSON.stringify({ ...page('103'), body: '# Shipping\n\nWe ship worldwide.' }) }];
        throw new Error(`unexpected ${name}`);
      },
      ['cloud-a:9'],
    );
    const { pages } = await read(ctx);
    // Newest first.
    expect(pages).toEqual([
      { id: '103', url: 'https://acme.atlassian.net/wiki/spaces/DOCS/pages/103', title: 'Page 103', body: '# Shipping\n\nWe ship worldwide.', updatedAt: '2026-12-02T10:00:00.000Z' },
      { id: '101', url: 'https://acme.atlassian.net/wiki/spaces/DOCS/pages/101', title: 'Page 101', body: 'ReturnsWithin 30 days.', updatedAt: UPDATED },
    ]);
    // One MCP session for the whole import.
    expect(opens).toEqual([{ url: 'https://mcp.atlassian.com/v2/mcp', token: 'tok' }]);
    // Storage format goes through the HTML converter; Markdown is kept as is.
    expect(converted.map(d => d.id)).toEqual(['101']);
    const listing = calls.filter(c => c.name === 'listConfluenceContent');
    expect(listing[0]).toMatchObject({ url: 'https://mcp.atlassian.com/v2/mcp', token: 'tok', args: { cloudId: 'cloud-a', spaceId: '9', type: 'page' } });
    expect(listing[1]!.args).toMatchObject({ cursor: 'abc' });
    expect(calls.filter(c => c.name === 'getConfluenceContent').map(c => c.args)).toEqual([
      { cloudId: 'cloud-a', id: '103' },
      { cloudId: 'cloud-a', id: '101' },
    ]);
  });

  test('picks the token can no longer see are skipped', async () => {
    const { read, ctx, calls } = setup(
      (name, args) => {
        if (name === 'listConfluenceContent' && args.spaceId === '1') throw gone();
        if (name === 'listConfluenceContent') return { results: [page('201')] };
        return { ...page('201'), body: '# Kept page' };
      },
      ['cloud-a:1', 'cloud-gone:5', 'cloud-b:2'],
    );
    expect((await read(ctx)).pages.map(p => p.id)).toEqual(['201']);
    // A site the token no longer sees is not asked at all.
    expect(calls.some(c => c.args.cloudId === 'cloud-gone')).toBe(false);
  });

  test('all picks gone means nothing found', async () => {
    const { read, ctx } = setup(() => {
      throw gone();
    }, ['cloud-a:1', 'cloud-gone:5']);
    expect(await read(ctx)).toEqual({ pages: [], found: 0 });
  });

  test('a page removed between listing and reading is skipped', async () => {
    const { read, ctx } = setup(
      (name, args) => {
        if (name === 'listConfluenceContent') return { results: [page('1'), page('2')] };
        if (args.id === '1') throw new McpError('getConfluenceContent failed: [{"type":"text","text":"Page not found"}]');
        return { ...page('2'), body: 'Body two, long enough.' };
      },
      ['cloud-a:9'],
    );
    expect((await read(ctx)).pages.map(p => p.id)).toEqual(['2']);
  });

  test('caps the listing at 1,000 current pages and fetches bodies for the newest 500 only', async () => {
    const perAnswer = 250;
    const archivedPerAnswer = 50;
    let next = 0;
    const { read, ctx, calls } = setup(
      (name, args) => {
        if (name === 'listConfluenceContent') {
          const results = Array.from({ length: perAnswer }, () => {
            next += 1;
            return page(String(next), { version: { createdAt: new Date(Date.parse(UPDATED) + next * MINUTE_MS).toISOString() } });
          });
          // Archived pages don't count toward the cap.
          const archived = Array.from({ length: archivedPerAnswer }, (_, i) => page(`old-${next}-${i}`, { status: 'archived' }));
          return { results: [...archived, ...results], _links: { next: `/wiki/api/v2/pages?cursor=${next}` } };
        }
        return { ...page(String(args.id)), body: 'Markdown body.' };
      },
      ['cloud-a:1', 'cloud-a:2', 'cloud-a:3', 'cloud-a:4', 'cloud-a:5'],
    );
    const { pages, found } = await read(ctx);
    expect(found).toBe(MAX_CONFLUENCE_PAGES);
    expect(MAX_CONFLUENCE_PAGES).toBe(1_000);
    expect(next).toBe(MAX_CONFLUENCE_PAGES);
    expect(calls.filter(c => c.name === 'listConfluenceContent')).toHaveLength(MAX_CONFLUENCE_PAGES / perAnswer);
    const fetchedIds = calls.filter(c => c.name === 'getConfluenceContent').map(c => Number(c.args.id));
    expect(fetchedIds).toHaveLength(IMPORT_MAX_DOCUMENTS);
    expect(Math.min(...fetchedIds)).toBe(MAX_CONFLUENCE_PAGES - IMPORT_MAX_DOCUMENTS + 1);
    expect(pages).toHaveLength(IMPORT_MAX_DOCUMENTS);
  });

  test('stops reading bodies after the time limit and keeps the pages read so far', async () => {
    const listed = 40;
    const { read, ctx, clock, opens } = setup(
      (name, args) => {
        if (name === 'listConfluenceContent') return { results: Array.from({ length: listed }, (_, i) => page(String(i + 1))) };
        return { ...page(String(args.id)), body: 'Markdown body.' };
      },
      ['cloud-a:1'],
    );
    clock.perCall = MINUTE_MS;
    const { pages } = await read(ctx);
    // The sites and the space listing take the first two minutes.
    const callsBeforeBodies = 2;
    expect(pages).toHaveLength(IMPORT_TIME_LIMIT_MS / MINUTE_MS - callsBeforeBodies);
    expect(opens).toHaveLength(1);
  });

  test('a malformed pick is skipped without a call', async () => {
    const { read, ctx, calls } = setup(() => ({ results: [] }), ['nocolon', ':9', 'cloud-a:']);
    expect(await read(ctx)).toEqual({ pages: [], found: 0 });
    expect(calls.map(c => c.name)).toEqual(['getAccessibleAtlassianResources']);
  });

  test('a refused sign-in asks for a new one; other MCP errors are retryable', async () => {
    const refused = setup(() => {
      throw new McpError('The app refused the sign-in.');
    }, ['cloud-a:1']);
    const error = await refused.read(refused.ctx).catch(e => e);
    expect(error).toBeInstanceOf(SignInLostError);
    expect(error.message).toBe('Sign in to Confluence again.');

    const busy = setup(() => {
      throw new McpError('The app answered 503.');
    }, ['cloud-a:1']);
    const retry = await busy.read(busy.ctx).catch(e => e);
    expect(retry).toBeInstanceOf(McpError);
    expect(retry).not.toBeInstanceOf(ImportError);
  });

  test('choosers list spaces across sites', async () => {
    const { choose, ctx, calls } = setup((_name, args) => {
      if (args.cloudId === 'cloud-a' && !args.cursor) return { results: [{ id: '9', key: 'DOCS', name: 'Docs', status: 'current' }, { id: '8', key: 'OLD', name: 'Old', status: 'archived' }], _links: { next: '/wiki/api/v2/spaces?cursor=n1' } };
      if (args.cloudId === 'cloud-a') return [{ type: 'text', text: JSON.stringify({ results: [{ id: '7', key: 'HR', name: 'People' }] }) }];
      return { results: [{ id: '3', key: 'LAB', name: 'Lab notes', status: 'current' }] };
    });
    const { source: _source, ...chooserContext } = ctx;
    expect(await choose(chooserContext)).toEqual([
      { id: 'cloud-a:9', title: 'Docs', parent: 'Acme' },
      { id: 'cloud-a:7', title: 'People', parent: 'Acme' },
      { id: 'cloud-b:3', title: 'Lab notes', parent: 'Acme Labs' },
    ]);
    const listing = calls.filter(c => c.name === 'listConfluenceSpaces');
    expect(listing[0]).toMatchObject({ url: 'https://mcp.atlassian.com/v2/mcp', args: { cloudId: 'cloud-a', limit: MAX_CHOICES } });
    expect(listing[1]!.args).toMatchObject({ cloudId: 'cloud-a', cursor: 'n1' });
  });

  test('the chooser skips a site whose spaces cannot be listed', async () => {
    const { choose, ctx } = setup((_name, args) => {
      if (args.cloudId === 'cloud-a') throw new McpError('listConfluenceSpaces failed: [{"type":"text","text":"This site has no Confluence"}]');
      return { results: [{ id: '3', key: 'LAB', name: 'Lab notes' }] };
    });
    expect(await choose(ctx)).toEqual([{ id: 'cloud-b:3', title: 'Lab notes', parent: 'Acme Labs' }]);

    const down = setup(() => {
      throw new McpError('The app answered 503.');
    });
    await expect(down.choose(down.ctx)).rejects.toThrow('The app answered 503.');
  });

  test('the chooser stops at 200 spaces', async () => {
    const perAnswer = 150;
    let next = 0;
    const { choose, ctx } = setup(() => ({
      results: Array.from({ length: perAnswer }, () => ({ id: String((next += 1)), key: `K${next}`, name: `Space ${next}` })),
      _links: { next: '/wiki/api/v2/spaces?cursor=more' },
    }));
    expect(await choose(ctx)).toHaveLength(MAX_CHOICES);
  });

  test('a refused sign-in while choosing asks for a new one', async () => {
    const { choose, ctx } = setup(() => {
      throw new McpError('The app refused the sign-in.');
    });
    await expect(choose(ctx)).rejects.toThrow(new SignInLostError('Sign in to Confluence again.'));
  });
});
