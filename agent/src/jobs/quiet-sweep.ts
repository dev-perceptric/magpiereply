import { actionsIn, UNFINISHED } from '../actions/store.js';
import { withFilesRead } from '../attachments.js';
import type { BrainClient } from '../brain.js';
import type { AppClient, AppConversation, AppMessage } from '../chatwoot.js';
import { channelRules } from '../channel-rules.js';
import { decrypt } from '../crypto.js';
import type { Db } from '../db.js';
import { recordHandoff } from '../handoffs.js';
import { claimQuietChats, clearQuietCheck, type QuietChat } from '../quiet.js';
import { findTeam, markWithPeople } from '../repo.js';
import { NEEDS_HUMAN } from '../train/types.js';
import { getFlag, monthSpend } from '../trust.js';
import { isPublicReply, newestId, isCustomerMessage, transcriptOf } from './turn.js';

// Looks at chats whose customer went quiet after Magpie's own answer. Solved ones are closed; the rest go to a person.
// A check that fails also goes to a person, so a failure never closes a chat.

const CHATS_PER_RUN = 50;
// Longer than a run can take, so two runs never work on the same chat.
const RETRY_MINUTES = 15;

export interface QuietDeps {
  db: Db;
  encryptionKey: string;
  appClientFor: (botToken: string) => AppClient;
  brain: BrainClient;
}

export async function sweepQuietChats(deps: QuietDeps): Promise<void> {
  if ((await getFlag(deps.db, 'all_paused')) || (await getFlag(deps.db, 'auto_paused'))) return;
  for (const chat of await claimQuietChats(deps.db, { limit: CHATS_PER_RUN, retryMinutes: RETRY_MINUTES })) {
    try {
      await checkQuietChat(deps, chat);
      await clearQuietCheck(deps.db, chat.teamId, chat.conversationId);
    } catch (error) {
      // The app didn't answer. The claim runs out and the chat comes due again.
      console.error(`[quiet] conversation ${chat.conversationId} of team ${chat.teamId}:`, error);
    }
  }
}

// Still Magpie's, with Magpie's answer as the last word.
function isStillQuiet(conversation: AppConversation, messages: AppMessage[]): boolean {
  if (conversation.status !== 'pending' || conversation.meta.assignee_type === 'User') return false;
  const last = messages.findLast(message => isCustomerMessage(message) || isPublicReply(message));
  return last !== undefined && isPublicReply(last) && last.sender?.type !== 'user';
}

async function checkQuietChat(deps: QuietDeps, chat: QuietChat): Promise<void> {
  const { teamId, conversationId } = chat;
  const team = await findTeam(deps.db, teamId);
  if (!team) return;
  const app = deps.appClientFor(decrypt(team.botTokenEnc, deps.encryptionKey));
  const messages = await app.listMessages(team.accountId, conversationId);
  if (!isStillQuiet(await app.getConversation(team.accountId, conversationId), messages)) return;
  // A refund that waits for someone has its own reminders.
  if ((await actionsIn(deps.db, teamId, conversationId)).some(action => UNFINISHED.includes(action.status))) return;

  const decision = await decide(deps, team, messages);
  // The customer may have written, or a teammate stepped in, while Magpie was deciding.
  const now = await app.listMessages(team.accountId, conversationId);
  if (newestId(now) !== newestId(messages) || !isStillQuiet(await app.getConversation(team.accountId, conversationId), now)) return;

  if (!decision.solved) {
    await app.openConversation(team.accountId, conversationId);
    await markWithPeople(deps.db, teamId, conversationId);
    await recordHandoff(deps.db, { teamId, conversationId, inboxId: chat.inboxId, reason: 'went_quiet' });
    await app.createPrivateNote(team.accountId, conversationId, `The customer went quiet and this doesn't look solved: ${decision.reason}`);
    const labels = await app.listConversationLabels(team.accountId, conversationId);
    if (!labels.includes(NEEDS_HUMAN)) await app.setConversationLabels(team.accountId, conversationId, [...labels, NEEDS_HUMAN].sort());
    return;
  }
  const { quiet_message: closing } = await channelRules(deps.db, teamId, chat.inboxId);
  // An earlier try may have sent it and then failed to close the chat.
  if (closing && now.findLast(isPublicReply)?.content !== closing) await app.sendReply(team.accountId, conversationId, closing);
  await app.createPrivateNote(team.accountId, conversationId, `Magpie closed this chat because the customer went quiet: ${decision.reason}`);
  await app.resolveConversation(team.accountId, conversationId);
}

async function decide(
  deps: QuietDeps,
  team: { id: number; monthlyCapUsd: number },
  messages: AppMessage[],
): Promise<{ solved: boolean; reason: string }> {
  if ((await monthSpend(deps.db, team.id)) >= team.monthlyCapUsd) {
    return { solved: false, reason: `Magpie reached this month's limit of $${team.monthlyCapUsd}, so it couldn't check.` };
  }
  try {
    const { solved, reason, cost_usd } = await deps.brain.quiet({ history: transcriptOf(await withFilesRead(deps.db, team.id, messages)) });
    await deps.db.query("insert into agent.usage (team_id, kind, cost_usd) values ($1, 'quiet', $2)", [team.id, Number(cost_usd)]);
    return { solved, reason: reason || (solved ? 'everything was answered.' : 'something may still be open.') };
  } catch (error) {
    console.error(`[quiet] team ${team.id}: the check failed:`, error);
    return { solved: false, reason: "Magpie couldn't check it." };
  }
}
