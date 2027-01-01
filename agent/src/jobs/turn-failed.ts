import { AppApiError, type AppClient, type AppConversation } from '../chatwoot.js';
import { decrypt } from '../crypto.js';
import type { Db } from '../db.js';
import { recordHandoff } from '../handoffs.js';
import type { TurnJob } from '../queue.js';
import { findTeam, getConversationState, saveConversationState } from '../repo.js';
import { isCustomerMessage, isPublicReply } from './turn.js';

export interface TurnFailedDeps {
  db: Db;
  encryptionKey: string;
  appClientFor: (botToken: string) => AppClient;
}

const FAILED_NOTE = "Magpie couldn't answer this because of a technical problem, so a person needs to reply.";

// A turn failed on every try (the brain or the app was down). The chat waits in Pending, where the team doesn't look,
// so it moves to Open with a note.
export async function giveFailedTurnToPeople(deps: TurnFailedDeps, job: TurnJob): Promise<void> {
  const { teamId, conversationId } = job;
  const team = await findTeam(deps.db, teamId);
  if (!team) return;
  const app = deps.appClientFor(decrypt(team.botTokenEnc, deps.encryptionKey));
  const conversation = await findConversation(app, team.accountId, conversationId);
  if (!conversation) return;
  let state = await getConversationState(deps.db, teamId, conversationId);

  if (conversation.status === 'pending') {
    const messages = await app.listMessages(team.accountId, conversationId);
    const last = messages.findLast(message => isCustomerMessage(message) || isPublicReply(message));
    if (!last || !isCustomerMessage(last)) return;
    await app.openConversation(team.accountId, conversationId);
    // A reply that never went out is for the person to use. Magpie sending it later would talk over them.
    const note = state.pendingReply ? `${FAILED_NOTE}\n\nMagpie wrote this but couldn't send it:\n\n${state.pendingReply}` : FAILED_NOTE;
    state = { ...state, handedOff: true, withPeople: true, pendingReply: null, pendingReplyDraftId: null, pendingReplyCounts: false, pendingNote: note };
    await saveConversationState(deps.db, teamId, conversationId, state);
    await recordHandoff(deps.db, { teamId, conversationId, inboxId: job.inboxId ?? null, reason: 'other' });
  }
  // Also what an earlier try saved and couldn't post.
  if (state.withPeople && state.pendingNote) {
    await app.createPrivateNote(team.accountId, conversationId, state.pendingNote);
    await saveConversationState(deps.db, teamId, conversationId, { ...state, pendingNote: null });
  }
}

// Null when the conversation was deleted.
async function findConversation(app: AppClient, accountId: number, conversationId: number): Promise<AppConversation | null> {
  try {
    return await app.getConversation(accountId, conversationId);
  } catch (error) {
    if (error instanceof AppApiError && error.status === 404) return null;
    throw error;
  }
}
