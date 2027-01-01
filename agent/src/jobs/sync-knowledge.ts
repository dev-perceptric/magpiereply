import { createHash } from 'node:crypto';
import { markStale } from '../answers/store.js';
import type { AppClient } from '../chatwoot.js';
import { listPortals, savePortals } from '../content.js';
import type { BrainArticle, BrainClient } from '../brain.js';
import { decrypt } from '../crypto.js';
import type { Db } from '../db.js';
import { listActiveTeams, teamForSync, saveKnowledgeHash, type ActiveTeam } from '../repo.js';
import { listDocuments, type KnowledgeDocument } from '../sources.js';

// A help center rarely has more than a few hundred articles; this stops a runaway loop on a broken page count.
const MAX_PAGES = 200;

export interface SyncDeps {
  db: Db;
  encryptionKey: string;
  appClientFor: (botToken: string) => AppClient;
  brain: BrainClient;
  // Where customers read the help center, for article links in answers.
  publicAppUrl: string;
  // Checks the answers whose page changed.
  recheckAnswers: (teamId: number) => Promise<void>;
  // Tells the team's phone agents to pick up the answers as they are now.
  refreshVoice: (teamId: number) => Promise<void>;
}

// Gives the brain everything each team's Magpie should know: every published article of its help centers, plus
// the pages read from its websites and files. Sends nothing when nothing changed, so the brain doesn't re-read
// (and pay for) the same text. With a team id, only that team (after one of its websites or files was read).
export async function syncKnowledge(deps: SyncDeps, onlyTeamId?: number): Promise<Array<{ teamId: number; articles: number; changed: boolean }>> {
  const results = [];
  for (const team of await teamsToSync(deps.db, onlyTeamId)) {
    try {
      results.push(await syncTeam(deps, team));
    } catch (error) {
      // One team's problem can't keep the teams after it on old articles. The next scheduled sync tries it again.
      if (onlyTeamId !== undefined) throw error;
      console.error(`[sync] team ${team.id} not synced:`, (error as Error).message);
    }
  }
  return results;
}

// One team is synced even while chat is off, because its phone agents use the same answers.
async function teamsToSync(db: Db, onlyTeamId?: number): Promise<ActiveTeam[]> {
  if (onlyTeamId === undefined) return listActiveTeams(db);
  const team = await teamForSync(db, onlyTeamId);
  return team ? [team] : [];
}

export async function syncTeam(deps: SyncDeps, team: ActiveTeam): Promise<{ teamId: number; articles: number; changed: boolean }> {
  const app = deps.appClientFor(decrypt(team.botTokenEnc, deps.encryptionKey));
  const articles: BrainArticle[] = [];
  const switchedOff = new Set((await listPortals(deps.db, team.id)).filter(known => !known.useForMagpie).map(known => known.slug));
  const read: Array<{ slug: string; name: string; articles: number }> = [];
  for (const portal of await app.listPortals(team.accountId)) {
    if (portal.archived) continue;
    const found = { slug: portal.slug, name: portal.name, articles: 0 };
    read.push(found);
    for (let page = 1; page <= MAX_PAGES; page++) {
      const batch = await app.listPublishedArticles(team.accountId, portal.slug, page);
      if (batch.length === 0) break;
      for (const article of batch) {
        if (!article.content?.trim()) continue;
        found.articles++;
        if (switchedOff.has(portal.slug)) continue;
        articles.push({
          id: String(article.id),
          title: article.title,
          body: article.content,
          url: articleUrl(deps.publicAppUrl, portal.slug, article.slug),
        });
      }
    }
  }
  await savePortals(deps.db, team.id, read);
  articles.sort((first, second) => Number(first.id) - Number(second.id));
  for (const document of await listDocuments(deps.db, team.id)) {
    articles.push({ id: documentId(document), title: document.title, body: document.body, url: document.url });
  }

  const hash = createHash('sha256').update(JSON.stringify(articles)).digest('hex');
  if (hash === team.knowledgeHash) return { teamId: team.id, articles: articles.length, changed: false };

  await deps.brain.putKnowledge(String(team.id), articles);
  await saveKnowledgeHash(deps.db, team.id, hash);
  if ((await markStale(deps.db, team.id, articles)) > 0) await deps.recheckAnswers(team.id);
  // An answer the team edited, switched off or deleted in Content changes on the phone too.
  await deps.refreshVoice(team.id);
  return { teamId: team.id, articles: articles.length, changed: true };
}

// Snippets are named by their source, since each has exactly one document. Imports are named by their kind.
function documentId(document: KnowledgeDocument): string {
  if (document.kind === 'snippet') return `snippet-${document.sourceId}`;
  if (document.kind === 'website') return `web-${document.id}`;
  if (document.kind === 'file') return `file-${document.id}`;
  return `${document.kind}-${document.id}`;
}

export function articleUrl(publicAppUrl: string, portalSlug: string, articleSlug: string): string {
  return new URL(`/hc/${encodeURIComponent(portalSlug)}/articles/${encodeURIComponent(articleSlug)}`, publicAppUrl).toString();
}
