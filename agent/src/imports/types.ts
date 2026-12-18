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
