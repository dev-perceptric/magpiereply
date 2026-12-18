import { describe, expect, test } from 'vitest';
import { ImportError, type ImportContext, type ImportedPage } from '../src/imports/types.js';
import { IMPORT_MAX_DOCUMENTS, IMPORT_READERS, newestDocuments } from '../src/imports/index.js';
import { createZendesk, normalizeZendeskUrl, zendesk as realZendesk } from '../src/imports/zendesk.js';
import type { ReaderClient } from '../src/reader.js';
import type { KnowledgeSource } from '../src/sources.js';

const BASE = 'https://help.example.com';
const PUBLIC_IP = '93.184.215.14';
const zendesk = createZendesk(async () => [PUBLIC_IP]);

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
    const { pages } = await zendesk(ctx);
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

  test('converts only the newest 500 and counts everything found', async () => {
    const routes: Record<string, () => Response> = { [LOCALES]: () => json({ default_locale: 'en-us' }) };
    let next = FIRST;
    for (let n = 0; n < 6; n += 1) {
      const following = `${FIRST}&page[after]=p${n}`;
      const articles = Array.from({ length: 100 }, (_, i) =>
        article(n * 100 + i, { updated_at: new Date(Date.UTC(2026, 0, 1) + (n * 100 + i) * 60_000).toISOString() }),
      );
      routes[next] = () => json({ articles, meta: { has_more: n < 5 }, links: { next: following } });
      next = following;
    }
    const { ctx, converted } = context(routes);
    const { pages, found } = await zendesk(ctx);
    expect(found).toBe(600);
    expect(converted).toHaveLength(500);
    expect(converted.some(document => document.id === '99')).toBe(false);
    expect(pages).toHaveLength(500);
    expect(pages[0]?.id).toBe('599');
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
    const { pages } = await zendesk(ctx);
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
    expect(await zendesk(ctx)).toEqual({ pages: [], found: 0 });
  });

  test('a 200 sign-in page is not public', async () => {
    const html = () => new Response('<html>Sign in</html>', { status: 200, headers: { 'content-type': 'text/html' } });
    const { ctx } = context({ [LOCALES]: html });
    await expect(zendesk(ctx)).rejects.toThrow(new ImportError('This help center is private or the address is wrong.'));
  });

  test('a redirect to a sign-in page on another host is not public', async () => {
    const { ctx } = context({ [LOCALES]: () => new Response(null, { status: 302, headers: { location: 'https://login.example.net/signin' } }), 'https://login.example.net/signin': () => new Response('<html>', { headers: { 'content-type': 'text/html' } }) });
    await expect(zendesk(ctx)).rejects.toThrow(new ImportError('This help center is private or the address is wrong.'));
  });

  test('a redirect to an internal host is refused', async () => {
    const lookup = async (host: string) => (host === 'internal.example.com' ? ['10.0.0.5'] : [PUBLIC_IP]);
    const { ctx, requested } = context({ [LOCALES]: () => new Response(null, { status: 301, headers: { location: 'https://internal.example.com/x' } }) });
    await expect(createZendesk(lookup)(ctx)).rejects.toBeInstanceOf(ImportError);
    expect(requested).toEqual([LOCALES]);
  });

  test('a cross-origin links.next stops paging', async () => {
    const { ctx, requested } = context({
      [LOCALES]: () => json({ default_locale: 'en-us' }),
      [FIRST]: () => json({ articles: [article(1)], meta: { has_more: true }, links: { next: 'https://evil.example.net/api' } }),
    });
    expect((await zendesk(ctx)).pages).toHaveLength(1);
    expect(requested).toEqual([LOCALES, FIRST]);
  });

  test('a hostname that resolves to 10.x is refused before any request', async () => {
    const { ctx, requested } = context({});
    await expect(createZendesk(async () => ['10.1.2.3'])(ctx)).rejects.toBeInstanceOf(ImportError);
    expect(requested).toEqual([]);
  });

  test('a private IP address is refused', async () => {
    const { ctx, requested } = context({});
    ctx.source = { ...ctx.source, url: 'https://169.254.169.254' };
    await expect(realZendesk(ctx)).rejects.toBeInstanceOf(ImportError);
    expect(requested).toEqual([]);
  });

  test('a non-443 port is refused', async () => {
    const { ctx, requested } = context({});
    ctx.source = { ...ctx.source, url: 'https://help.example.com:8443' };
    await expect(zendesk(ctx)).rejects.toBeInstanceOf(ImportError);
    expect(requested).toEqual([]);
  });

  test('every request gets a timeout, and a timeout is a plain retryable error', async () => {
    const { ctx } = context({});
    const signals: Array<AbortSignal | null | undefined> = [];
    ctx.fetch = (async (_url: string | URL | Request, init?: RequestInit) => {
      signals.push(init?.signal);
      throw new DOMException('timed out', 'TimeoutError');
    }) as typeof fetch;
    const error = await zendesk(ctx).catch(caught => caught as Error);
    expect(signals[0]).toBeInstanceOf(AbortSignal);
    expect(error).toBeInstanceOf(Error);
    expect(error).not.toBeInstanceOf(ImportError);
  });

  test('is registered', () => {
    expect(IMPORT_READERS.zendesk).toBe(realZendesk);
  });
});

describe('newestDocuments', () => {
  test('keeps the newest 500', () => {
    const pages: ImportedPage[] = Array.from({ length: 812 }, (_, n) => ({
      id: String(n),
      url: null,
      title: `T${n}`,
      body: 'x',
      updatedAt: new Date(Date.UTC(2026, 0, 1) + n * 60_000).toISOString(),
    }));
    const kept = newestDocuments(pages, page => page.updatedAt);
    expect(IMPORT_MAX_DOCUMENTS).toBe(500);
    expect(kept).toHaveLength(500);
    expect(kept[0]?.id).toBe('811');
    expect(kept.at(-1)?.id).toBe('312');
  });

  test('passes small lists through and puts undated items last', () => {
    expect(newestDocuments([], () => null)).toEqual([]);
    const items = [{ id: 'undated', at: null }, { id: 'dated', at: '2026-01-01T00:00:00Z' }];
    expect(newestDocuments(items, item => item.at).map(item => item.id)).toEqual(['dated', 'undated']);
  });
});
