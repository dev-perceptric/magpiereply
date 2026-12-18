import { McpError } from '../mcp.js';
import type { ReaderClient } from '../reader.js';
import type { KnowledgeSource } from '../sources.js';

export interface ImportContext {
  source: KnowledgeSource;
  token: string | null; // null for Zendesk
  site: string | null; // Shopify's shop domain; null otherwise
  reader: ReaderClient;
  fetch: typeof fetch;
}

export interface ImportedPage {
  id: string;
  url: string | null;
  title: string;
  body: string;
  updatedAt: string;
}

export type ImportReader = (context: ImportContext) => Promise<ImportedPage[]>;

// A problem the team can fix; the message is shown on the row.
export class ImportError extends Error {}

// The provider refused the sign-in during a read; the app has to be connected again.
export class SignInLostError extends ImportError {}

// A Notion page or a Confluence space the team can pick to import. `parent` groups choices (a Confluence site).
export interface ImportChoice {
  id: string;
  title: string;
  parent: string | null;
}

export type ImportChooser = (context: Omit<ImportContext, 'source'>) => Promise<ImportChoice[]>;

// The most choices a chooser lists.
export const MAX_CHOICES = 200;

// A tool's own error (callTool's "<tool> failed: ...") saying the page or space is gone or no longer shared with
// the sign-in. The server itself answering 404 is not one: that is retried.
// Matches "notion-fetch failed: Could not find page ... object_not_found" and "... failed: 404 Not Found";
// rejects "notion-fetch failed: rate_limited" and "The app answered 404.".
export function isGoneError(error: unknown): boolean {
  if (!(error instanceof McpError) || !/^\S+ failed: /.test(error.message)) return false;
  return /not.found|could not find|object_not_found|\b404\b|restricted_resource/i.test(error.message);
}
