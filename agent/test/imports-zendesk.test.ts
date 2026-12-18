import { describe, expect, test } from 'vitest';
import { ImportError, type ImportContext, type ImportedPage } from '../src/imports/types.js';
import { IMPORT_MAX_DOCUMENTS, IMPORT_READERS, limitDocuments } from '../src/imports/index.js';
import { normalizeZendeskUrl, zendesk } from '../src/imports/zendesk.js';
import type { ReaderClient } from '../src/reader.js';
import type { KnowledgeSource } from '../src/sources.js';

const BASE = 'https://help.example.com';

function json(body: unknown, status = 200, headers: Record<string, string> = {}) {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', ...headers } });
}

function context(routes: Record<string, () => Response>) {
  const requested: string[] = [];
  const converted: Array<{ id: string; html: string }> = [];
  const reader = {
    htmlToMarkdown: async (documents: Array<{ id: string; html: string }>) => {
      converted.push(...documents);
      return new Map(documents.map(document => [document.id, `MD ${document.html}`]));
    },
  } as unknown as ReaderClient;
  const fetcher = (async (input: string | URL | Request) => {
    const url = String(input);
    requested.push(url);
    const route = routes[url];
    return route ? route() : json({}, 404);
  }) as typeof fetch;
  const source = { id: 1, teamId: 1, kind: 'zendesk', url: BASE } as unknown as KnowledgeSource;
  const ctx: ImportContext = { source, token: null, site: null, reader, fetch: fetcher };
  return { ctx, requested, converted };
}

const article = (id: number, extra: Record<string, unknown> = {}) => ({
  id,
  title: `Article ${id}`,
  html_url: `${BASE}/hc/en-us/articles/${id}`,
  updated_at: '2026-12-01T00:00:00Z',
  draft: false,
  body: `<p>Body ${id}</p>`,
  ...extra,
});

const LOCALES = `${BASE}/api/v2/help_center/locales.json`;
const FIRST = `${BASE}/api/v2/help_center/en-us/articles.json?page[size]=100`;
const SECOND = `${BASE}/api/v2/help_center/en-us/articles.json?page[size]=100&page[after]=abc`;

describe('normalizeZendeskUrl', () => {
  test('keeps the origin and https only', () => {
    expect(normalizeZendeskUrl('https://help.example.com/hc/en-us//')).toBe('https://help.example.com');
    expect(normalizeZendeskUrl('acme.zendesk.com')).toBe('https://acme.zendesk.com');
    expect(normalizeZendeskUrl('http://acme.zendesk.com')).toBeNull();
    expect(normalizeZendeskUrl('not an address')).toBeNull();
    expect(normalizeZendeskUrl('')).toBeNull();
  });
});

describe('zendesk', () => {
  test('reads every page of published articles as Markdown', async () => {
    const { ctx, requested, converted } = context({
      [LOCALES]: () => json({ locales: ['en-us'], default_locale: 'en-us' }),
      [FIRST]: () => json({ articles: [article(1), article(2, { draft: true })], meta: { has_more: true }, links: { next: SECOND } }),
      [SECOND]: () => json({ articles: [article(3)], meta: { has_more: false }, links: { next: null } }),
    });
    const pages = await zendesk(ctx);
    expect(requested).toEqual([LOCALES, FIRST, SECOND]);
    expect(pages.map(page => page.id)).toEqual(['1', '3']);
    expect(converted.map(document => document.id)).toEqual(['1', '3']);
    expect(pages[0]).toEqual({
      id: '1',
      url: `${BASE}/hc/en-us/articles/1`,
      title: 'Article 1',
      body: 'MD <p>Body 1</p>',
      updatedAt: '2026-12-01T00:00:00Z',
    });
  });

  test('stops after 10 pages', async () => {
    const routes: Record<string, () => Response> = { [LOCALES]: () => json({ default_locale: 'en-us' }) };
    let next = FIRST;
    for (let n = 1; n <= 12; n += 1) {
      const following = `${FIRST}&page[after]=p${n}`;
      routes[next] = () => json({ articles: [article(n)], meta: { has_more: true }, links: { next: following } });
      next = following;
    }
    const { ctx, requested } = context(routes);
    const pages = await zendesk(ctx);
    expect(pages).toHaveLength(10);
    expect(requested).toHaveLength(11);
  });

  test.each([401, 403, 404])('a %i means the help center is not public', async status => {
    const { ctx } = context({ [LOCALES]: () => json({}, status) });
    await expect(zendesk(ctx)).rejects.toThrow(new ImportError('This help center is private or the address is wrong.'));
    await expect(zendesk(ctx)).rejects.toBeInstanceOf(ImportError);
  });

  test('a 404 on the articles also means not public', async () => {
    const { ctx } = context({ [LOCALES]: () => json({ default_locale: 'en-us' }), [FIRST]: () => json({}, 404) });
    await expect(zendesk(ctx)).rejects.toBeInstanceOf(ImportError);
  });

  test('429 and 5xx throw a plain error so the queue retries', async () => {
    for (const status of [429, 503]) {
      const { ctx } = context({ [LOCALES]: () => json({}, status) });
      const error = await zendesk(ctx).catch(caught => caught as Error);
      expect(error).toBeInstanceOf(Error);
      expect(error).not.toBeInstanceOf(ImportError);
    }
  });

  test('an empty list is an empty result', async () => {
    const { ctx } = context({
      [LOCALES]: () => json({ default_locale: 'en-us' }),
      [FIRST]: () => json({ articles: [], meta: { has_more: false }, links: {} }),
    });
    expect(await zendesk(ctx)).toEqual([]);
  });

  test('is registered', () => {
    expect(IMPORT_READERS.zendesk).toBe(zendesk);
  });
});

describe('limitDocuments', () => {
  test('keeps the newest 500', () => {
    const pages: ImportedPage[] = Array.from({ length: 812 }, (_, n) => ({
      id: String(n),
      url: null,
      title: `T${n}`,
      body: 'x',
      updatedAt: new Date(Date.UTC(2026, 0, 1) + n * 60_000).toISOString(),
    }));
    const { pages: kept, found } = limitDocuments(pages);
    expect(IMPORT_MAX_DOCUMENTS).toBe(500);
    expect(found).toBe(812);
    expect(kept).toHaveLength(500);
    expect(kept[0]?.id).toBe('811');
    expect(kept.at(-1)?.id).toBe('312');
  });

  test('passes small lists through', () => {
    expect(limitDocuments([]).found).toBe(0);
  });
});
