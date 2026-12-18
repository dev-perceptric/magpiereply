import { NOT_PUBLIC, publicFetch, resolveAll, type Lookup } from './public-fetch.js';
import { ImportError, newestDocuments, type ImportContext, type ImportResult } from './types.js';

const MAX_PAGES = 10; // 1,000 articles

// "https://help.example.com/hc/en-us//" and "help.example.com" both become an https origin; anything else is null.
export function normalizeZendeskUrl(input: string): string | null {
  const text = input.trim();
  if (!text) return null;
  const withScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(text) ? text : `https://${text}`;
  try {
    const url = new URL(withScheme);
    if (url.protocol !== 'https:' || !url.hostname.includes('.')) return null;
    return url.origin;
  } catch {
    return null;
  }
}

async function getJson<T>(context: ImportContext, lookup: Lookup, url: string): Promise<T> {
  const response = await publicFetch(context.fetch, url, { headers: { accept: 'application/json' } }, lookup);
  if ([401, 403, 404].includes(response.status)) throw new ImportError(NOT_PUBLIC);
  // 429 and 5xx are plain errors so the queue retries.
  if (!response.ok) throw new Error(`Zendesk answered ${response.status}.`);
  // A 200 that isn't JSON is a sign-in page.
  if (!(response.headers.get('content-type') ?? '').includes('json')) throw new ImportError(NOT_PUBLIC);
  try {
    return (await response.json()) as T;
  } catch {
    throw new ImportError(NOT_PUBLIC);
  }
}

interface Article {
  id: number;
  title?: string;
  html_url?: string;
  updated_at?: string;
  draft?: boolean;
  body?: string | null;
}

interface ArticlesAnswer {
  articles?: Article[];
  meta?: { has_more?: boolean };
  links?: { next?: string | null };
}

export function createZendesk(lookup: Lookup = resolveAll) {
  return async function zendesk(context: ImportContext): Promise<ImportResult> {
    const base = context.source.url ?? '';
    const { default_locale: locale } = await getJson<{ default_locale?: string }>(context, lookup, `${base}/api/v2/help_center/locales.json`);
    if (!locale) throw new ImportError(NOT_PUBLIC);

    const origin = new URL(base).origin;
    const articles: Article[] = [];
    let next: string | null = `${base}/api/v2/help_center/${locale}/articles.json?page[size]=100`;
    for (let page = 0; next && page < MAX_PAGES; page += 1) {
      const answer: ArticlesAnswer = await getJson<ArticlesAnswer>(context, lookup, next);
      articles.push(...(answer.articles ?? []).filter(article => !article.draft && article.body));
      const following: string | null = answer.meta?.has_more ? (answer.links?.next ?? null) : null;
      next = following && sameOrigin(following, origin) ? following : null;
    }

    // Only the articles that will be kept are converted.
    const newest = newestDocuments(articles, article => article.updated_at);
    const markdown = await context.reader.htmlToMarkdown(newest.map(article => ({ id: String(article.id), html: article.body ?? '' })));
    const pages = newest.map(article => ({
      id: String(article.id),
      url: article.html_url ?? null,
      title: article.title ?? '',
      body: markdown.get(String(article.id)) ?? '',
      updatedAt: article.updated_at ?? new Date(0).toISOString(),
    }));
    return { pages, found: articles.length };
  };
}

function sameOrigin(url: string, origin: string): boolean {
  try {
    return new URL(url).origin === origin;
  } catch {
    return false;
  }
}

export const zendesk = createZendesk();
