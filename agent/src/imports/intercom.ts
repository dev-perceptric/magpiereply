import { McpError, openSession } from '../mcp.js';
import { PROVIDERS } from '../apps.js';
import { IMPORT_TIME_LIMIT_MS, newestDocuments, SignInLostError, type ImportContext, type ImportResult } from './types.js';

const PER_PAGE = 150;
const MAX_PAGES = 7; // 1,050 articles; only 500 are kept

type OpenSession = typeof openSession;

// Assumed article shape (Intercom's MCP page does not publish it): id, title, url, state, body (HTML) and updated_at
// (epoch seconds, or an ISO string).
interface Article {
  id?: string | number;
  title?: string;
  url?: string | null;
  state?: string;
  body?: string | null;
  updated_at?: number | string;
}

// The one place that knows how Intercom answers. Assumes the list is an array, or an object holding it under `data`
// or `articles`, either as structured content or as JSON text in the first content block.
export function parseArticles(answer: unknown): Article[] {
  let value = answer;
  if (Array.isArray(value) && value[0]?.type === 'text' && typeof value[0].text === 'string') {
    try {
      value = JSON.parse(value[0].text);
    } catch {
      return [];
    }
  }
  if (Array.isArray(value)) return value as Article[];
  const holder = value as { data?: Article[]; articles?: Article[] } | null;
  return holder?.data ?? holder?.articles ?? [];
}

// get_article answers one article, as an object or as JSON text in the first content block.
export function parseOne(answer: unknown): Article {
  let value = answer;
  if (Array.isArray(value) && value[0]?.type === 'text' && typeof value[0].text === 'string') {
    try {
      value = JSON.parse(value[0].text);
    } catch {
      return {};
    }
  }
  const holder = value as Article & { article?: Article };
  return holder?.article ?? holder ?? {};
}

function toIso(value: number | string | undefined): string {
  if (typeof value === 'number') return new Date(value * 1000).toISOString();
  if (typeof value === 'string' && !Number.isNaN(Date.parse(value))) return value;
  return new Date(0).toISOString();
}

export function createIntercom(open: OpenSession = openSession, now: () => number = Date.now) {
  return async function intercom(context: ImportContext): Promise<ImportResult> {
    const url = PROVIDERS.intercom.mcpUrl as string;
    const token = context.token ?? '';
    const deadline = now() + IMPORT_TIME_LIMIT_MS;
    const articles: Article[] = [];
    let newest: Article[] = [];
    try {
      // One session for the whole import.
      const session = await open(url, token, context.fetch);
      for (let page = 1; page <= MAX_PAGES; page += 1) {
        const listed = parseArticles(await session.call('list_articles', { page, per_page: PER_PAGE }));
        articles.push(...listed.filter(article => article.id !== undefined && article.state === 'published'));
        if (listed.length < PER_PAGE) break;
      }
      // The list may leave the body out; then each article is read on its own.
      // Only the newest ones that will be kept need a body.
      newest = newestDocuments(articles, article => toIso(article.updated_at));
      for (const article of newest) {
        if (article.body) continue;
        // Past the time limit the articles read so far are kept.
        if (now() >= deadline) break;
        article.body = parseOne(await session.call('get_article', { id: String(article.id) })).body;
      }
    } catch (error) {
      if (error instanceof McpError && /refused the sign-in/.test(error.message)) throw new SignInLostError('Sign in to Intercom again.');
      throw error;
    }

    // Only the articles that will be kept are converted.
    const withBody = newest.filter(article => article.body);
    const markdown = await context.reader.htmlToMarkdown(withBody.map(article => ({ id: String(article.id), html: article.body ?? '' })));
    const pages = withBody.map(article => ({
      id: String(article.id),
      url: article.url ?? null,
      title: article.title ?? '',
      body: markdown.get(String(article.id)) ?? '',
      updatedAt: toIso(article.updated_at),
    }));
    return { pages, found: articles.length };
  };
}

export const intercom = createIntercom();
