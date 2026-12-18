import type { ImportKind } from '../sources.js';
import { IMPORT_MAX_DOCUMENTS, type ImportChooser, type ImportedPage, type ImportReader } from './types.js';
import { confluence, confluenceChooser } from './confluence.js';
import { intercom } from './intercom.js';
import { notion, notionChooser } from './notion.js';
import { shopify } from './shopify.js';
import { zendesk } from './zendesk.js';

export { IMPORT_MAX_DOCUMENTS };

export const IMPORT_READERS: Partial<Record<ImportKind, ImportReader>> = {
  shopify,
  zendesk,
  intercom,
  notion,
  confluence,
};

// Imports where the team picks what to read: Notion pages, Confluence spaces.
export const IMPORT_CHOOSERS: Partial<Record<ImportKind, ImportChooser>> = {
  notion: notionChooser,
  confluence: confluenceChooser,
};

// Keeps the newest IMPORT_MAX_DOCUMENTS by updatedAt, newest first, and says how many were found.
export function limitDocuments(pages: ImportedPage[]): { pages: ImportedPage[]; found: number } {
  const newest = [...pages].sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
  return { pages: newest.slice(0, IMPORT_MAX_DOCUMENTS), found: pages.length };
}
