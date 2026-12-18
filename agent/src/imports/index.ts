import type { ImportKind } from '../sources.js';
import type { ImportedPage, ImportReader } from './types.js';
import { intercom } from './intercom.js';
import { shopify } from './shopify.js';
import { zendesk } from './zendesk.js';

export const IMPORT_MAX_DOCUMENTS = 500;

// Readers for notion and confluence land with their own tasks.
export const IMPORT_READERS: Partial<Record<ImportKind, ImportReader>> = {
  shopify,
  zendesk,
  intercom,
};

// Keeps the newest IMPORT_MAX_DOCUMENTS by updatedAt, newest first, and says how many were found.
export function limitDocuments(pages: ImportedPage[]): { pages: ImportedPage[]; found: number } {
  const newest = [...pages].sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt));
  return { pages: newest.slice(0, IMPORT_MAX_DOCUMENTS), found: pages.length };
}
