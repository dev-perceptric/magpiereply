import { describe, expect, test } from 'vitest';
import { ImportError, SignInLostError, type ImportContext } from '../src/imports/types.js';
import { IMPORT_READERS } from '../src/imports/index.js';
import { createIntercom, intercom } from '../src/imports/intercom.js';
import { McpError } from '../src/mcp.js';
import type { ReaderClient } from '../src/reader.js';
import type { KnowledgeSource } from '../src/sources.js';

const article = (id: number, extra: Record<string, unknown> = {}) => ({
  id: String(id),
  title: `Article ${id}`,
  url: `https://help.example.com/en/articles/${id}`,
  state: 'published',
  body: `<p>Body ${id}</p>`,
  updated_at: 1764583200,
  ...extra,
});

function setup(call: (name: string, args: Record<string, unknown>) => unknown, now?: () => number) {
  const calls: Array<{ url: string; token: string; name: string; args: Record<string, unknown> }> = [];
  const reader = {
    htmlToMarkdown: async (docs: Array<{ id: string; html: string }>) => new Map(docs.map(d => [d.id, d.html.replace(/<[^>]+>/g, '')])),
  } as unknown as ReaderClient;
  const opens: string[] = [];
  const reade = createIntercom(async (url: string, token: string) => {
    opens.push(url);
    return {
      listTools: async () => [],
      call: async (name: string, args: Record<string, unknown>) => {
        calls.push({ url, token, name, args });
        return call(name, args);
      },
    };
  }, now);
  const ctx: ImportContext = { source: { id: 1, teamId: 1, kind: 'intercom' } as unknown as KnowledgeSource, token: 'tok', site: null, reader, fetch };
  return { reade, ctx, calls, opens };
}

describe('intercom', () => {
  test('is registered', () => {
    expect(IMPORT_READERS.intercom).toBe(intercom);
  });

  test('published articles, body as Markdown', async () => {
    const { reade, ctx, calls } = setup(() => ({ data: [article(1), article(2, { state: 'draft' })] }));
    const { pages } = await reade(ctx);
    expect(pages).toEqual([
      { id: '1', url: 'https://help.example.com/en/articles/1', title: 'Article 1', body: 'Body 1', updatedAt: '2025-12-01T10:00:00.000Z' },
    ]);
    expect(calls[0]).toMatchObject({ url: 'https://mcp.intercom.com/mcp', token: 'tok', name: 'list_articles', args: { page: 1, per_page: 150 } });
  });

  test('reads text content blocks and pages until a short page', async () => {
    const full = Array.from({ length: 150 }, (_, i) => article(i + 1));
    const { reade, ctx, calls, opens } = setup((_n, args) => (args.page === 1 ? [{ type: 'text', text: JSON.stringify({ data: full }) }] : { data: [article(999)] }));
    const { pages } = await reade(ctx);
    expect(pages).toHaveLength(151);
    expect(calls.map(c => c.args.page)).toEqual([1, 2]);
    // One MCP session for the whole import.
    expect(opens).toEqual(['https://mcp.intercom.com/mcp']);
  });

  test('fetches the body with get_article when the list leaves it out', async () => {
    const { reade, ctx, calls } = setup(name => (name === 'list_articles' ? { data: [article(5, { body: undefined })] } : article(5)));
    const [page] = (await reade(ctx)).pages;
    expect(page!.body).toBe('Body 5');
    expect(calls[1]).toMatchObject({ name: 'get_article', args: { id: '5' } });
  });

  test('keeps what it read when the time limit passes', async () => {
    let minutes = 0;
    const list = [1, 2, 3].map(id => article(id, { body: undefined }));
    const { reade, ctx } = setup(
      (name, args) => (name === 'list_articles' ? { data: list } : ((minutes += 6), article(Number(args.id)))),
      () => minutes * 60_000,
    );
    expect((await reade(ctx)).pages).toHaveLength(2);
  });

  test('a refused sign-in asks for a new one; other MCP errors are retryable', async () => {
    const refused = setup(() => {
      throw new McpError('The app refused the sign-in.');
    });
    const error = await refused.reade(refused.ctx).catch(e => e);
    expect(error).toBeInstanceOf(SignInLostError);
    expect(error.message).toBe('Sign in to Intercom again.');

    const other = setup(() => {
      throw new McpError('The app answered 503.');
    });
    const retry = await other.reade(other.ctx).catch(e => e);
    expect(retry).toBeInstanceOf(Error);
    expect(retry).not.toBeInstanceOf(ImportError);
  });

  test('only the newest 500 get a body fetched', async () => {
    const list = Array.from({ length: 150 }, (_, i) => article(i + 1, { body: undefined, updated_at: 1000 + i }));
    const more = Array.from({ length: 150 }, (_, i) => article(i + 151, { body: undefined, updated_at: 1000 + i + 150 }));
    const evenMore = Array.from({ length: 150 }, (_, i) => article(i + 301, { body: undefined, updated_at: 1000 + i + 300 }));
    const last = Array.from({ length: 100 }, (_, i) => article(i + 451, { body: undefined, updated_at: 1000 + i + 450 }));
    const pagesBy = [list, more, evenMore, last];
    const extra = [article(9001, { body: undefined, updated_at: 1 }), article(9002, { body: undefined, updated_at: 2 })];
    const { reade, ctx, calls } = setup((name, args) => {
      if (name === 'get_article') return article(Number((args as { id: string }).id));
      return { data: args.page === 4 ? [...last, ...extra].slice(0, 150) : (pagesBy[(args.page as number) - 1] ?? []) };
    });
    const { pages, found } = await reade(ctx);
    const fetched = calls.filter(c => c.name === 'get_article').map(c => c.args.id);
    expect(fetched).toHaveLength(500);
    expect(found).toBe(552);
    expect(pages).toHaveLength(500);
    expect(fetched).not.toContain('9001');
    expect(fetched).not.toContain('9002');
  });
});
