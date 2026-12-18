import { McpError, openSession } from '../mcp.js';
import { PROVIDERS } from '../apps.js';
import {
  IMPORT_MAX_DOCUMENTS,
  IMPORT_TIME_LIMIT_MS,
  isGoneError,
  isToolError,
  MAX_CHOICES,
  SignInLostError, type ImportChoice, type ImportContext, type ImportedPage } from './types.js';

// Pages listed per import across all picked spaces; only the newest IMPORT_MAX_DOCUMENTS get a body read.
export const MAX_CONFLUENCE_PAGES = 1_000;

// Confluence's own most per list call.
const LIST_LIMIT = 250;

type OpenSession = typeof openSession;

// Assumed getAccessibleAtlassianResources answer: the REST accessible-resources list, [{ id (the cloudId), name, url }].
interface Site {
  id?: string;
  name?: string;
  url?: string;
}

// Assumed listConfluenceSpaces answer: Confluence REST v2, { results: [{ id, key, name, status }], _links: { next } }.
interface Space {
  id?: string | number;
  key?: string;
  name?: string;
  status?: string;
}

// Assumed listConfluenceContent / getConfluenceContent page: Confluence REST v2 fields. `body` is either a string
// (Markdown or storage HTML) or { storage: { value } } / { view: { value } }.
interface Page {
  id?: string | number;
  title?: string;
  status?: string;
  version?: { createdAt?: string };
  _links?: { webui?: string };
  body?: string | { storage?: { value?: string }; view?: { value?: string } };
}

interface Listing<T> {
  items: T[];
  nextCursor: string | null;
}

// Tools answer either structured content or JSON text in the first content block.
function unwrap(answer: unknown): unknown {
  if (Array.isArray(answer) && answer[0]?.type === 'text' && typeof answer[0].text === 'string') {
    try {
      return JSON.parse(answer[0].text);
    } catch {
      return null;
    }
  }
  return answer;
}

export function parseSites(answer: unknown): Site[] {
  const value = unwrap(answer) as Site[] | { resources?: Site[] } | null;
  if (Array.isArray(value)) return value;
  return value?.resources ?? [];
}

// A list answer: its items under `results`, and the next cursor as `nextCursor` or inside REST's `_links.next` URL.
export function parseListing<T>(answer: unknown): Listing<T> {
  const value = unwrap(answer) as { results?: T[]; nextCursor?: string | null; _links?: { next?: string } } | T[] | null;
  if (Array.isArray(value)) return { items: value, nextCursor: null };
  const next = value?._links?.next;
  const fromLink = next ? new URL(next, 'https://confluence.invalid').searchParams.get('cursor') : null;
  return { items: value?.results ?? [], nextCursor: value?.nextCursor ?? fromLink };
}

export function parsePage(answer: unknown): Page {
  const value = unwrap(answer) as Page | { page?: Page } | null;
  if (!value || typeof value !== 'object') return {};
  return 'page' in value && value.page ? value.page : (value as Page);
}

function bodyOf(page: Page): string {
  if (typeof page.body === 'string') return page.body;
  return page.body?.storage?.value ?? page.body?.view?.value ?? '';
}

// Storage format is HTML (with ac: macros); anything else is taken as Markdown.
function isHtml(body: string): boolean {
  // Matches "<p>Hi</p>", "<h1>", "<ac:structured-macro"; rejects "# Hi" and "a < b".
  return /<\/?(p|h[1-6]|div|ul|ol|li|table|br|span|a|strong|em|ac:[a-z-]+)[\s>/]/i.test(body);
}

function pageUrl(site: Site | undefined, page: Page): string | null {
  const webui = page._links?.webui;
  if (!webui) return null;
  // An absolute link is used as is: matches "https://acme.atlassian.net/wiki/x"; rejects "/spaces/DOCS/pages/1".
  if (/^https?:\/\//.test(webui)) return webui;
  // One trailing slash off the site: "https://acme.atlassian.net/" loses it; "https://acme.atlassian.net" is unchanged.
  return site?.url ? `${site.url.replace(/\/$/, '')}/wiki${webui}` : null;
}

function signInLost(error: unknown): unknown {
  // The session's "The app refused the sign-in." (a 401 or 403); not "The app answered 503.".
  if (error instanceof McpError && /refused the sign-in/.test(error.message)) return new SignInLostError('Sign in to Confluence again.');
  return error;
}

// "<cloudId>:<spaceId>", split on the first colon; null when either part is missing.
function splitPick(pick: string): { cloudId: string; spaceId: string } | null {
  const at = pick.indexOf(':');
  if (at <= 0 || at === pick.length - 1) return null;
  return { cloudId: pick.slice(0, at), spaceId: pick.slice(at + 1) };
}

function isCurrent(page: Page): boolean {
  return page.id !== undefined && (page.status ?? 'current') === 'current';
}

export function createConfluence(open: OpenSession = openSession, now: () => number = Date.now) {
  return async function confluence(context: ImportContext): Promise<ImportedPage[]> {
    const url = PROVIDERS.atlassian.mcpUrl as string;
    const token = context.token ?? '';
    const deadline = now() + IMPORT_TIME_LIMIT_MS;
    const listed: Array<{ cloudId: string; page: Page }> = [];
    const read: Array<{ cloudId: string; page: Page; body: string }> = [];
    let sites: Map<string, Site>;
    try {
      // One session for the whole import.
      const session = await open(url, token, context.fetch);
      const found = parseSites(await session.call('getAccessibleAtlassianResources', {}));
      sites = new Map(found.filter(site => site.id).map(site => [String(site.id), site]));

      for (const pick of context.source.settings.spaceKeys ?? []) {
        const parts = splitPick(pick);
        // A malformed pick, or a site the sign-in no longer reaches, is skipped.
        if (!parts || !sites.has(parts.cloudId)) continue;
        const { cloudId, spaceId } = parts;
        let cursor: string | null = null;
        try {
          do {
            const args: Record<string, unknown> = { cloudId, spaceId, type: 'page', limit: LIST_LIMIT, ...(cursor ? { cursor } : {}) };
            const page: Listing<Page> = parseListing<Page>(await session.call('listConfluenceContent', args));
            const room = MAX_CONFLUENCE_PAGES - listed.length;
            // Only current pages count toward the cap.
            listed.push(...page.items.filter(isCurrent).slice(0, room).map(item => ({ cloudId, page: item })));
            cursor = page.nextCursor;
          } while (cursor && listed.length < MAX_CONFLUENCE_PAGES);
        } catch (error) {
          // A space that was deleted or is no longer shared with the sign-in is skipped.
          if (!isGoneError(error)) throw error;
        }
        if (listed.length >= MAX_CONFLUENCE_PAGES) break;
      }

      // Newest first; only the ones that will be kept need a body. Past the time limit the bodies read so far are kept.
      const newest = listed
        .sort((a, b) => Date.parse(b.page.version?.createdAt ?? '') - Date.parse(a.page.version?.createdAt ?? '') || 0)
        .slice(0, IMPORT_MAX_DOCUMENTS);
      for (const entry of newest) {
        if (now() >= deadline) break;
        let body = bodyOf(entry.page);
        if (!body) {
          try {
            body = bodyOf(parsePage(await session.call('getConfluenceContent', { cloudId: entry.cloudId, id: String(entry.page.id) })));
          } catch (error) {
            // A page removed since it was listed is skipped.
            if (isGoneError(error)) continue;
            throw error;
          }
        }
        if (body) read.push({ ...entry, body });
      }
    } catch (error) {
      throw signInLost(error);
    }

    const html = read.filter(entry => isHtml(entry.body));
    const markdown = await context.reader.htmlToMarkdown(html.map(entry => ({ id: String(entry.page.id), html: entry.body })));
    return read.map(entry => {
      const id = String(entry.page.id);
      return {
        id,
        url: pageUrl(sites.get(entry.cloudId), entry.page),
        title: entry.page.title ?? '',
        body: isHtml(entry.body) ? (markdown.get(id) ?? '') : entry.body,
        updatedAt: entry.page.version?.createdAt ?? new Date(0).toISOString(),
      };
    });
  };
}

// Spaces on every Atlassian site the sign-in reaches, at most MAX_CHOICES. Archived spaces are left out.
export function createConfluenceChooser(open: OpenSession = openSession) {
  return async function confluenceChooser(context: Omit<ImportContext, 'source'>): Promise<ImportChoice[]> {
    const url = PROVIDERS.atlassian.mcpUrl as string;
    const token = context.token ?? '';
    const choices: ImportChoice[] = [];
    try {
      const session = await open(url, token, context.fetch);
      const sites = parseSites(await session.call('getAccessibleAtlassianResources', {})).filter(site => site.id);
      for (const site of sites) {
        let cursor: string | null = null;
        try {
          do {
            const args: Record<string, unknown> = { cloudId: site.id, limit: MAX_CHOICES, ...(cursor ? { cursor } : {}) };
            const listing: Listing<Space> = parseListing<Space>(await session.call('listConfluenceSpaces', args));
            const active = listing.items.filter(space => space.id !== undefined && space.status !== 'archived');
            const room = MAX_CHOICES - choices.length;
            choices.push(...active.slice(0, room).map(space => ({ id: `${site.id}:${space.id}`, title: space.name?.trim() || space.key || 'Untitled', parent: site.name ?? null })));
            cursor = listing.nextCursor;
          } while (cursor && choices.length < MAX_CHOICES);
        } catch (error) {
          // A site without Confluence, or one the sign-in can't list, is left out; the other sites still show.
          if (!isToolError(error)) throw error;
        }
        if (choices.length >= MAX_CHOICES) break;
      }
    } catch (error) {
      throw signInLost(error);
    }
    return choices;
  };
}

export const confluence = createConfluence();
export const confluenceChooser = createConfluenceChooser();
