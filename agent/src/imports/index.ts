import type { ImportKind } from '../sources.js';
import { IMPORT_MAX_DOCUMENTS, newestDocuments, type ImportChooser, type ImportReader } from './types.js';
import { confluence, confluenceChooser } from './confluence.js';
import { intercom } from './intercom.js';
import { notion, notionChooser } from './notion.js';
import { shopify } from './shopify.js';
import { zendesk } from './zendesk.js';

export { IMPORT_MAX_DOCUMENTS, newestDocuments };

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
