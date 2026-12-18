import { McpError, openSession } from '../mcp.js';
import { PROVIDERS } from '../apps.js';
import { IMPORT_TIME_LIMIT_MS, isGoneError, MAX_CHOICES, SignInLostError, type ImportChoice, type ImportContext, type ImportedPage, type ImportResult } from './types.js';

// Picked pages and the child pages under them; walking stops here.
export const MAX_NOTION_PAGES = 1_000;

// The sidebar sections the picker lists pages from (notion-list-pages `source`).
const CHOOSER_SOURCES = ['private', 'shared', 'favorites'] as const;

type OpenSession = typeof openSession;

// Assumed notion-fetch answer (Notion documents the fields in prose only): title, url, page_last_edited_at and
// `text`, which wraps the page's Notion Markdown in <page><content>…</content></page>.
interface FetchedPage {
  title?: string;
  url?: string;
  text?: string;
  page_last_edited_at?: string;
  last_edited_time?: string;
}

// Assumed notion-list-pages answer: { results: [{ type, id?, url, title }], nextCursor }.
interface ListedPage {
  type?: string;
  id?: string;
  url?: string;
  title?: string;
}

// Tools answer either structured content or JSON text in the first content block.
function unwrap(answer: unknown): unknown {
  if (Array.isArray(answer) && answer[0]?.type === 'text' && typeof answer[0].text === 'string') {
    try {
      return JSON.parse(answer[0].text);
    } catch {
      return { text: answer[0].text };
    }
  }
  return answer;
}

// Notion ids are 32 hex characters, with or without dashes; one form keeps the walk from visiting a page twice.
function normalizeId(id: string): string {
  // Every dash: "1a2b3c4d-..." loses them, "1a2b3c4d..." is unchanged.
  return id.replace(/-/g, '').toLowerCase();
}

// The page id at the end of a Notion URL.
function idFromUrl(url: string): string | null {
  // 32 hex characters (or the dashed form) at the end, before any query:
  // matches "https://www.notion.so/Returns-<32 hex>" and "…/<32 hex>?pvs=4"; rejects "https://www.notion.so/Returns".
  const match = /([0-9a-f]{32}|[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})(?:[?#].*)?$/i.exec(url.trim());
  return match ? normalizeId(match[1]!) : null;
}

export function parseFetchedPage(answer: unknown): FetchedPage {
  const value = unwrap(answer);
  return value && typeof value === 'object' ? (value as FetchedPage) : {};
}

// The page's own Markdown: what sits inside <content>, or the whole text when there is no wrapper.
export function pageMarkdown(text: string): string {
  // Matches "<content>\n# Hi\n</content>"; rejects "# Hi" (kept whole).
  const match = /<content>([\s\S]*)<\/content>/.exec(text);
  return (match ? match[1]! : text).trim();
}

// Child pages named in a page's Markdown, as <page url="…">Title</page> (the URL sometimes in {{ }}).
export function childPageIds(markdown: string): string[] {
  // Matches '<page url="{{https://www.notion.so/Child-<32 hex>}}">Child</page>'; rejects '<database url="…">'.
  const links = [...markdown.matchAll(/<page\s+url="\{*([^"}]+)\}*"/g)];
  return links.map(link => idFromUrl(link[1]!)).filter((id): id is string => id !== null);
}

// The stored text: child page and database links become their titles.
export function withoutLinks(markdown: string): string {
  // Matches '<page url="{{https://www.notion.so/x}}">Child</page>' and '<database url="…">Tasks</database>', keeping
  // "Child" and "Tasks"; rejects plain "Child".
  return markdown.replace(/<(page|database)\b[^>]*>([\s\S]*?)<\/\1>/g, '$2');
}

export function parsePageList(answer: unknown): { pages: ListedPage[]; nextCursor: string | null } {
  const value = unwrap(answer) as { results?: ListedPage[]; pages?: ListedPage[]; nextCursor?: string | null; next_cursor?: string | null } | null;
  return { pages: value?.results ?? value?.pages ?? [], nextCursor: value?.nextCursor ?? value?.next_cursor ?? null };
}

function signInLost(error: unknown): unknown {
  // The session's "The app refused the sign-in." (a 401 or 403); not "The app answered 503.".
  if (error instanceof McpError && /refused the sign-in/.test(error.message)) return new SignInLostError('Sign in to Notion again.');
  return error;
}

export function createNotion(open: OpenSession = openSession, now: () => number = Date.now) {
  return async function notion(context: ImportContext): Promise<ImportResult> {
    const url = PROVIDERS.notion.mcpUrl as string;
    const token = context.token ?? '';
    const deadline = now() + IMPORT_TIME_LIMIT_MS;
    const queue = (context.source.settings.pageIds ?? []).map(normalizeId);
    const seen = new Set(queue);
    const pages: ImportedPage[] = [];
    try {
      // One session for the whole walk. Past the time limit the pages read so far are kept.
      const session = await open(url, token, context.fetch);
      while (queue.length > 0 && pages.length < MAX_NOTION_PAGES && now() < deadline) {
        const id = queue.shift()!;
        let fetched: FetchedPage;
        try {
          fetched = parseFetchedPage(await session.call('notion-fetch', { id }));
        } catch (error) {
          // A pick or child the sign-in can no longer see is skipped.
          if (isGoneError(error)) continue;
          throw error;
        }
        const markdown = pageMarkdown(fetched.text ?? '');
        pages.push({
          id,
          url: fetched.url ?? null,
          title: fetched.title ?? '',
          body: withoutLinks(markdown),
          updatedAt: fetched.page_last_edited_at ?? fetched.last_edited_time ?? new Date(0).toISOString(),
        });
        for (const child of childPageIds(markdown)) {
          if (seen.has(child)) continue;
          seen.add(child);
          queue.push(child);
        }
      }
    } catch (error) {
      throw signInLost(error);
    }
    // Notion answers in Markdown, so nothing is converted; the read keeps the newest IMPORT_MAX_DOCUMENTS.
    return { pages, found: pages.length };
  };
}

// Pages in the signed-in person's Notion sidebar, at most MAX_CHOICES. Databases are left out.
export function createNotionChooser(open: OpenSession = openSession) {
  return async function notionChooser(context: Omit<ImportContext, 'source'>): Promise<ImportChoice[]> {
    const url = PROVIDERS.notion.mcpUrl as string;
    const token = context.token ?? '';
    const choices = new Map<string, ImportChoice>();
    try {
      const session = await open(url, token, context.fetch);
      for (const source of CHOOSER_SOURCES) {
        let cursor: string | null = null;
        do {
          const args: Record<string, unknown> = { source, limit: MAX_CHOICES, ...(cursor ? { cursor } : {}) };
          const listed = parsePageList(await session.call('notion-list-pages', args));
          for (const page of listed.pages) {
            if (page.type !== 'page' || choices.size >= MAX_CHOICES) continue;
            const id = page.id ? normalizeId(page.id) : idFromUrl(page.url ?? '');
            if (id && !choices.has(id)) choices.set(id, { id, title: page.title?.trim() || 'Untitled', parent: null });
          }
          cursor = listed.nextCursor;
        } while (cursor && choices.size < MAX_CHOICES);
        if (choices.size >= MAX_CHOICES) break;
      }
    } catch (error) {
      throw signInLost(error);
    }
    return [...choices.values()];
  };
}

export const notion = createNotion();
export const notionChooser = createNotionChooser();
