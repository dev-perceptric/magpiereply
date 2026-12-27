import { knownQuestions, learnLater, nothingToLearn, saveLearned, takeChatsToLearn, type ChatToLearn } from '../answers/learn.js';
import { saveRecheck } from '../answers/store.js';
import { withFilesRead } from '../attachments.js';
import type { BrainClient, BrainLearnChat } from '../brain.js';
import { AppApiError, type AppClient } from '../chatwoot.js';
import { decrypt } from '../crypto.js';
import type { Db } from '../db.js';
import { findTeam } from '../repo.js';
import { getFlag, isNearCap } from '../trust.js';
import { transcriptOf } from './turn.js';

// Reads chats the content didn't cover and adds their questions to the Answers page. Nobody waits for this, so it's
// done in groups, and it stops before the team's monthly limit to leave the rest for customers.

const CHATS_PER_RUN = 60;
// The brain reads this many in one call.
const CHATS_PER_CALL = 20;
// Longer than a run can take, so two runs never read the same chat.
const RETRY_MINUTES = 20;
const NEAR_CAP_HOURS = 24;
const NOT_FOUND = 404;

export interface LearnDeps {
  db: Db;
  encryptionKey: string;
  appClientFor: (botToken: string) => AppClient;
  brain: BrainClient;
  refreshVoice: (teamId: number) => Promise<void>;
}

export async function learnFromChats(deps: LearnDeps): Promise<void> {
  if (await getFlag(deps.db, 'all_paused')) return;
  const due = await takeChatsToLearn(deps.db, { limit: CHATS_PER_RUN, retryMinutes: RETRY_MINUTES });
  for (const teamId of new Set(due.map(chat => chat.teamId))) {
    const chats = due.filter(chat => chat.teamId === teamId);
    try {
      if (await isNearCap(deps.db, teamId)) {
        await learnLater(deps.db, chats.map(chat => chat.id), NEAR_CAP_HOURS);
        continue;
      }
      for (let start = 0; start < chats.length; start += CHATS_PER_CALL) await learnGroup(deps, teamId, chats.slice(start, start + CHATS_PER_CALL));
    } catch (error) {
      // These chats come due again.
      console.error(`[learn] team ${teamId}:`, error);
    }
  }
}

async function learnGroup(deps: LearnDeps, teamId: number, chats: ChatToLearn[]): Promise<void> {
  const { db, brain } = deps;
  const read = await readChats(deps, teamId, chats);
  if (read.length === 0) return;
  const learned = await brain.learn({ known: await knownQuestions(db, teamId), chats: read });
  await saveCost(db, teamId, learned.cost_usd);
  const added = await saveLearned(db, teamId, chats.filter(chat => read.some(item => item.id === chat.id)), learned.chats);
  if (added.length === 0) return;
  // The content may say it after all, and then nobody has to write it.
  const checked = await brain.answers({ team_id: String(teamId), conversations: [], settled: [], recheck: added });
  await saveCost(db, teamId, checked.cost_usd);
  await saveRecheck(db, teamId, checked.questions);
  if (checked.questions.some(question => question.kind === 'found')) await deps.refreshVoice(teamId);
}

const saveCost = (db: Db, teamId: number, costUsd: string) => db.query("insert into agent.usage (team_id, kind, cost_usd) values ($1, 'learn', $2)", [teamId, Number(costUsd)]);

async function readChats(deps: LearnDeps, teamId: number, chats: ChatToLearn[]): Promise<BrainLearnChat[]> {
  const team = (await findTeam(deps.db, teamId))!;
  const app = deps.appClientFor(decrypt(team.botTokenEnc, deps.encryptionKey));
  const read: BrainLearnChat[] = [];
  for (const chat of chats) {
    // Someone already put the question into words.
    if (chat.fromCall || chat.suggestedBy) {
      const reply = chat.answer ? [{ role: 'agent' as const, content: chat.answer }] : [];
      read.push({ id: chat.id, history: [{ role: 'customer', content: chat.question }, ...reply], wrong_reply: null });
      continue;
    }
    try {
      const history = transcriptOf(await withFilesRead(deps.db, teamId, await app.listMessages(team.accountId, chat.conversationId)));
      if (history.some(message => message.role === 'customer')) read.push({ id: chat.id, history, wrong_reply: chat.wrongReply });
      else await nothingToLearn(deps.db, [chat.id]);
    } catch (error) {
      if (!(error instanceof AppApiError) || error.status !== NOT_FOUND) throw error;
      // The conversation was deleted.
      await nothingToLearn(deps.db, [chat.id]);
    }
  }
  return read;
}
