import { describe, expect, test } from 'vitest';
import { ImportError, SignInLostError, type ImportContext } from '../src/imports/types.js';
import { IMPORT_CHOOSERS, IMPORT_READERS } from '../src/imports/index.js';
import { IMPORT_TIME_LIMIT_MS, MAX_CHOICES } from '../src/imports/types.js';
import { createNotion, createNotionChooser, MAX_NOTION_PAGES, notion, notionChooser } from '../src/imports/notion.js';
import { McpError } from '../src/mcp.js';
import type { ReaderClient } from '../src/reader.js';
import type { KnowledgeSource } from '../src/sources.js';

// Notion ids are 32 hex characters; picks may carry the dashed form.
const ID_LENGTH = 32;
const HEX = 16;
const hexId = (n: number) => n.toString(HEX).padStart(ID_LENGTH, '0');
const P1 = '1'.repeat(ID_LENGTH);
const P2 = '2'.repeat(ID_LENGTH);
const P3 = '3'.repeat(ID_LENGTH);
const dashed = (id: string) => id.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, '$1-$2-$3-$4-$5');
const titleOf = (id: string) => `Page ${id.charAt(0)}`;
const pageUrl = (id: string) => `https://www.notion.so/Page-${id}`;

// notion-fetch answers JSON text: title, url and the page wrapped in <page>, its Markdown inside <content>.
function fetched(id: string, content: string, extra: Record<string, unknown> = {}) {
  const text = `Here is the result of "view" for the Page with URL ${pageUrl(id)}\n<page url="${pageUrl(id)}">\n<properties>{"title":"${titleOf(id)}"}</properties>\n<content>\n${content}\n</content>\n</page>`;
  return [{ type: 'text', text: JSON.stringify({ metadata: { type: 'page' }, title: titleOf(id), url: pageUrl(id), text, ...extra }) }];
}

function setup(call: (name: string, args: Record<string, unknown>) => unknown, pageIds?: string[]) {
  const calls: Array<{ url: string; token: string; name: string; args: Record<string, unknown> }> = [];
  const converted: string[] = [];
  const reader = {
    htmlToMarkdown: async (docs: Array<{ id: string; html: string }>) => {
      converted.push(...docs.map(d => d.id));
      return new Map();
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
        return call(name, args);
      },
    };
  };
  const source = { id: 1, teamId: 1, kind: 'notion', settings: { pageIds } } as unknown as KnowledgeSource;
  const ctx: ImportContext = { source, token: 'tok', site: null, reader, fetch };
  return { read: createNotion(open, now), choose: createNotionChooser(open), ctx, calls, converted, opens, clock };
}

const MINUTE_MS = 60_000;

const gone = (id: string) => new McpError(`notion-fetch failed: [{"type":"text","text":"Could not find page with ID: ${id}. object_not_found"}]`);

describe('notion', () => {
  test('is registered as reader and chooser', () => {
    expect(IMPORT_READERS.notion).toBe(notion);
    expect(IMPORT_CHOOSERS.notion).toBe(notionChooser);
  });

  test('Notion reads picked pages and their children', async () => {
    const { read, ctx, calls, converted, opens } = setup(
      (_name, args) => {
        if (args.id === P1) return fetched(P1, `# Welcome\nStart here.\n<page url="{{${pageUrl(P2)}}}">Child</page>\n<database url="{{https://www.notion.so/db-${P3}}}">Db</database>`, { page_last_edited_at: '2026-12-01T10:00:00.000Z' });
        if (args.id === P2) return fetched(P2, `Child text\n<page url="${pageUrl(P1)}">Back to parent</page>`);
        throw new Error(`unexpected ${String(args.id)}`);
      },
      [dashed(P1)],
    );
    const { pages } = await read(ctx);
    expect(pages.map(page => page.id)).toEqual([P1, P2]);
    expect(pages[0]).toEqual({
      id: P1,
      url: pageUrl(P1),
      title: titleOf(P1),
      // Child page and database links keep only their titles.
      body: '# Welcome\nStart here.\nChild\nDb',
      updatedAt: '2026-12-01T10:00:00.000Z',
    });
    expect(calls[0]).toMatchObject({ url: 'https://mcp.notion.com/mcp', token: 'tok', name: 'notion-fetch', args: { id: P1 } });
    expect(calls.map(c => c.args.id)).toEqual([P1, P2]);
    expect(pages[1]!.body).toBe('Child text\nBack to parent');
    // One MCP session for the whole import.
    expect(opens).toEqual([{ url: 'https://mcp.notion.com/mcp', token: 'tok' }]);
    // Notion answers Markdown already.
    expect(converted).toEqual([]);
  });

  test('a picked page the token can no longer see is skipped', async () => {
    const { read, ctx } = setup(
      (_name, args) => {
        if (args.id === P1) throw gone(P1);
        return fetched(P3, 'Still here');
      },
      [P1, P3],
    );
    expect((await read(ctx)).pages.map(page => page.id)).toEqual([P3]);
  });

  test('all picks gone means nothing found', async () => {
    const { read, ctx } = setup((_name, args) => {
      throw gone(String(args.id));
    }, [P1, P2]);
    expect(await read(ctx)).toEqual({ pages: [], found: 0 });
  });

  test('no picks reads nothing', async () => {
    const { read, ctx, calls } = setup(() => fetched(P1, 'x'));
    expect(await read(ctx)).toEqual({ pages: [], found: 0 });
    expect(calls).toEqual([]);
  });

  test('stops walking children at 1,000 pages', async () => {
    const childrenPerPage = 5;
    let next = 1;
    const { read, ctx, calls } = setup((_name, args) => {
      const children = Array.from({ length: childrenPerPage }, () => `<page url="${pageUrl(hexId((next += 1)))}">c</page>`).join('\n');
      return fetched(String(args.id), `text\n${children}`);
    }, [hexId(1)]);
    const { pages } = await read(ctx);
    expect(MAX_NOTION_PAGES).toBe(1000);
    expect(pages).toHaveLength(MAX_NOTION_PAGES);
    expect(calls).toHaveLength(MAX_NOTION_PAGES);
  });

  test('stops after the time limit and keeps the pages read so far', async () => {
    let next = 1;
    const { read, ctx, clock, opens } = setup((_name, args) => fetched(String(args.id), `text\n<page url="${pageUrl(hexId((next += 1)))}">c</page>`), [hexId(1)]);
    clock.perCall = MINUTE_MS;
    const { pages } = await read(ctx);
    expect(pages).toHaveLength(IMPORT_TIME_LIMIT_MS / MINUTE_MS);
    expect(opens).toHaveLength(1);
  });

  test('a refused sign-in asks for a new one; other MCP errors are retryable', async () => {
    const refused = setup(() => {
      throw new McpError('The app refused the sign-in.');
    }, [P1]);
    const error = await refused.read(refused.ctx).catch(e => e);
    expect(error).toBeInstanceOf(SignInLostError);
    expect(error.message).toBe('Sign in to Notion again.');

    const refusedAtStart = setup(() => [], [P1]);
    const refusingOpen = createNotion(async () => {
      throw new McpError('The app refused the sign-in.');
    });
    await expect(refusingOpen(refusedAtStart.ctx)).rejects.toThrow(new SignInLostError('Sign in to Notion again.'));

    const limited = setup(() => {
      throw new McpError('notion-fetch failed: [{"type":"text","text":"{\\"code\\":\\"rate_limited\\"}"}]');
    }, [P1]);
    const retry = await limited.read(limited.ctx).catch(e => e);
    expect(retry).toBeInstanceOf(McpError);
    expect(retry).not.toBeInstanceOf(ImportError);
  });

  test('choosers list pages', async () => {
    const { choose, ctx, calls } = setup((_name, args) => {
      if (args.source === 'private' && !args.cursor) {
        return { results: [{ type: 'page', id: dashed(P1), url: pageUrl(P1), title: 'Handbook' }, { type: 'database', id: P3, url: pageUrl(P3), title: 'Tasks' }], nextCursor: 'c2' };
      }
      if (args.source === 'private') return [{ type: 'text', text: JSON.stringify({ results: [{ type: 'page', url: pageUrl(P2), title: 'FAQ' }] }) }];
      if (args.source === 'shared') return { results: [{ type: 'page', id: P1, url: pageUrl(P1), title: 'Handbook' }] };
      return { results: [] };
    });
    const { source: _source, ...chooserContext } = ctx;
    expect(await choose(chooserContext)).toEqual([
      { id: P1, title: 'Handbook', parent: null },
      { id: P2, title: 'FAQ', parent: null },
    ]);
    expect(calls[0]).toMatchObject({ url: 'https://mcp.notion.com/mcp', name: 'notion-list-pages', args: { source: 'private', limit: MAX_CHOICES } });
    expect(calls[1]!.args).toMatchObject({ source: 'private', cursor: 'c2' });
  });

  test('the chooser stops at 200 pages', async () => {
    const perAnswer = 150;
    let next = 0;
    const { choose, ctx, calls } = setup(() => ({
      results: Array.from({ length: perAnswer }, () => ({ type: 'page', url: pageUrl(hexId((next += 1))), title: `T${next}` })),
      nextCursor: 'more',
    }));
    expect(MAX_CHOICES).toBe(200);
    expect(await choose(ctx)).toHaveLength(MAX_CHOICES);
    expect(calls.map(c => c.args.cursor)).toEqual([undefined, 'more']);
  });
});
