import { accessFor, IMPORT_PROVIDER, PROVIDERS, type AppsDeps } from '../apps.js';
import type { Db } from '../db.js';
import { IMPORT_READERS, limitDocuments } from '../imports/index.js';
import { ImportError } from '../imports/types.js';
import { ReaderError, type ReaderClient } from '../reader.js';
import { fileOf, findSource, isImportKind, saveRead, saveReadFailure, type ImportKind, type KnowledgeSource, type ReadPage } from '../sources.js';

// Pages per website. Enough for a store's help and policy pages, small enough to read in a few minutes.
export const WEBSITE_MAX_PAGES = 50;
// A page or file with less text than this is almost always a menu or an empty page.
const MIN_PAGE_CHARS = 80;

export interface ReadDeps {
  db: Db;
  reader: ReaderClient;
  // Tells the sync job to send this team's knowledge to the brain again.
  syncTeam: (teamId: number) => Promise<void>;
  // The team's app sign-ins, for imports.
  apps: AppsDeps;
  // How imports reach the providers; the global fetch when not given.
  fetch?: typeof fetch;
}

// Reads one website, file or import and saves its pages. A problem the team can fix (a bad address, a file with no
// text, a lost sign-in) marks the source failed for them to see; anything else is thrown so the queue tries again.
// A failed read keeps the pages of the last good one.
export async function readSource(deps: ReadDeps, sourceId: number, finalTry: boolean): Promise<void> {
  const source = await findSource(deps.db, sourceId);
  if (!source) return; // deleted while waiting

  try {
    if (isImportKind(source.kind)) {
      await readImport(deps, source, source.kind);
      return;
    }
    let pages;
    if (source.kind === 'website') {
      pages = await deps.reader.readWebsite(source.url!, WEBSITE_MAX_PAGES);
    } else {
      const file = await fileOf(deps.db, sourceId);
      if (!file) return; // already read; a file is read once
      pages = await deps.reader.readFile(file);
    }
    const kept = pages
      .map(page => ({ url: page.url, title: page.title.trim() || source.fileName || source.url || 'Untitled', body: page.markdown.trim() }))
      .filter(page => page.body.length >= MIN_PAGE_CHARS);
    if (kept.length === 0) {
      await saveReadFailure(deps.db, sourceId, source.kind === 'website' ? 'No pages with text were found.' : 'No text was found in this file.');
      return;
    }
    await saveRead(deps.db, sourceId, kept);
    await deps.syncTeam(source.teamId);
  } catch (error) {
    const teamCanFix = (error instanceof ReaderError && error.status >= 400 && error.status < 500) || error instanceof ImportError;
    if (teamCanFix || finalTry) {
      await saveReadFailure(deps.db, sourceId, teamCanFix ? error.message : "Couldn't read this right now. Try again later.");
      if (teamCanFix) return;
    }
    throw error;
  }
}

// Reads a team's products or articles from a provider with its sign-in, keeping the newest IMPORT_MAX_DOCUMENTS.
async function readImport(deps: ReadDeps, source: KnowledgeSource, kind: ImportKind): Promise<void> {
  const read = IMPORT_READERS[kind];
  if (!read) throw new ImportError("This import isn't ready yet.");
  let access: { token: string | null; site: string | null } = { token: null, site: null };
  if (kind !== 'zendesk') {
    const signedIn = await accessFor(deps.apps, source.teamId, IMPORT_PROVIDER[kind]);
    if (!signedIn) throw new ImportError(`Sign in to ${signInName(kind)} again.`);
    access = signedIn;
  }
  const imported = await read({ source, token: access.token, site: access.site, reader: deps.reader, fetch: deps.fetch ?? fetch });
  const kept = imported
    .map(page => ({ ...page, title: page.title.trim() || 'Untitled', body: page.body.trim() }))
    .filter(page => page.body.length >= MIN_PAGE_CHARS);
  if (kept.length === 0) throw new ImportError('Nothing to import was found.');
  const { pages, found } = limitDocuments(kept);
  const saved: ReadPage[] = pages.map(page => ({ url: page.url, title: page.title, body: page.body }));
  await saveRead(deps.db, source.id, saved, found);
  await deps.syncTeam(source.teamId);
}

// Confluence is signed in through Atlassian, but the team knows it as Confluence.
function signInName(kind: Exclude<ImportKind, 'zendesk'>): string {
  return kind === 'confluence' ? 'Confluence' : PROVIDERS[IMPORT_PROVIDER[kind]].name;
}
