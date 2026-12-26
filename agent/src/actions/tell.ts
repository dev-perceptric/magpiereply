import type { AppClient } from '../chatwoot.js';
import { decrypt } from '../crypto.js';
import type { Db } from '../db.js';
import { findTeam } from '../repo.js';
import { addMessages, claimMessages, markSent, tryMessageAt, type PendingMessage } from './store.js';

// Delivers what actions have to tell people. A message is saved with the change it's about, so it survives a crash
// and a restart of the app, and it's looked for before it's sent again.

export interface TellDeps {
  db: Db;
  encryptionKey: string;
  appClientFor: (botToken: string) => AppClient;
}

// The waits after each failed try. After the last one, it's given up.
const RETRY_MINUTES = [1, 5, 15, 60];
// The app's clock and ours can be a little apart.
const CLOCK_SLACK_SECONDS = 60;

async function wasDelivered(app: AppClient, accountId: number, message: PendingMessage): Promise<boolean> {
  const since = message.createdAt.getTime() / 1000 - CLOCK_SLACK_SECONDS;
  const messages = await app.listMessages(accountId, message.conversationId);
  return messages.some(sent => sent.private === (message.audience === 'team') && sent.created_at >= since && sent.content?.trim() === message.content.trim());
}

async function deliver(app: AppClient, accountId: number, message: PendingMessage): Promise<void> {
  const { conversationId } = message;
  // An earlier try may have reached the conversation before it failed here.
  if (message.attempts > 1 && (await wasDelivered(app, accountId, message))) return;
  if (message.audience === 'customer') {
    await app.sendReply(accountId, conversationId, message.content);
    return;
  }
  // The note comes last: the rest can be done twice without anyone noticing.
  if (message.assignTeamId !== null) await app.assignTeam(accountId, conversationId, message.assignTeamId);
  if (message.priority !== null) await app.setPriority(accountId, conversationId, message.priority);
  if (message.needsPerson) await app.openConversation(accountId, conversationId);
  await app.createPrivateNote(accountId, conversationId, message.content);
}

export async function sendMessages(deps: TellDeps, now: Date): Promise<number> {
  let sent = 0;
  for (const message of await claimMessages(deps.db, now)) {
    try {
      const team = await findTeam(deps.db, message.teamId);
      if (!team) throw new Error(`team ${message.teamId} is gone`);
      await deliver(deps.appClientFor(decrypt(team.botTokenEnc, deps.encryptionKey)), team.accountId, message);
      await markSent(deps.db, message.id, now);
      sent += 1;
    } catch (error) {
      console.error(`[actions] couldn't deliver message ${message.id} (try ${message.attempts}):`, error instanceof Error ? error.message : error);
      const wait = RETRY_MINUTES[message.attempts - 1];
      await tryMessageAt(deps.db, message.id, wait === undefined ? null : new Date(now.getTime() + wait * 60_000));
      if (wait === undefined && message.audience === 'customer') {
        const content = `Magpie couldn't send the customer this message, so send it yourself:\n\n${message.content}`;
        await addMessages(deps.db, message.actionId, [{ audience: 'team', content, priority: 'high', needsPerson: true }], now);
      }
    }
  }
  return sent;
}
