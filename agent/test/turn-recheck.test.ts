import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import type { Db } from '../src/db.js';
import { handleTurn } from '../src/jobs/turn.js';
import { saveConversationState } from '../src/repo.js';
import { answeringBrain, chatApp, createTestTeam, ENCRYPTION_KEY, freshDb } from './helpers.js';

let db: Db;

beforeEach(async () => {
  db ??= await freshDb();
  await db.query('truncate agent.teams restart identity cascade');
  await db.query('delete from agent.flags');
});

afterAll(async () => {
  await db?.query('delete from agent.flags');
  await db?.end();
});

const question = { id: 1, content: 'Do you ship to Canada?', message_type: 0, private: false, created_at: 1 };
const ANSWER = 'Yes, we ship to Canada.';

// Runs one Auto turn. Something happens in the app while Magpie writes its answer.
async function turnWhile(happens: (chat: ReturnType<typeof chatApp>) => Promise<unknown> | void) {
  const { teamId } = await createTestTeam(db);
  await db.query("update agent.inbox_settings set mode = 'auto'");
  const chat = chatApp({ messages: [question] });
  const { brain } = answeringBrain();
  const slowBrain: typeof brain = {
    ...brain,
    runTurn: async request => {
      await happens(chat);
      return brain.runTurn(request);
    },
  };
  await handleTurn({ db, encryptionKey: ENCRYPTION_KEY, appClientFor: chat.appClientFor, brain: slowBrain }, { id: 'j1', data: { teamId, conversationId: 55, inboxId: 3 } });
  const drafts = await db.query<{ reply: string; status: string }>('select reply, status from agent.drafts');
  return { chat, drafts: drafts.rows };
}

describe('right before Magpie sends an answer', () => {
  it('sends it when nothing changed', async () => {
    const { chat } = await turnWhile(() => undefined);
    expect(chat.replies()).toEqual([ANSWER]);
  });

  it.each([
    ['a teammate replied', (chat: ReturnType<typeof chatApp>) => chat.teammate("Hi, it's Priya. Let me check.")],
    ['a teammate opened the chat', (chat: ReturnType<typeof chatApp>) => void (chat.status = 'open')],
    ['the channel went back to Draft', () => db.query("update agent.inbox_settings set mode = 'draft'")],
    ['the team turned Magpie off', () => db.query("update agent.teams set mode = 'off'")],
    ['Auto was paused for everyone', () => db.query("insert into agent.flags (name, value) values ('auto_paused', true)")],
    ['Magpie was paused for everyone', () => db.query("insert into agent.flags (name, value) values ('all_paused', true)")],
  ])('keeps it as a draft when %s', async (_what, happens) => {
    const { chat, drafts } = await turnWhile(async app => void (await happens(app)));
    expect(chat.replies()).not.toContain(ANSWER);
    expect(chat.status).toBe('open');
    expect(drafts).toEqual([{ reply: ANSWER, status: 'pending' }]);
  });
});

it('drops a reply saved by a failed try once a teammate has answered', async () => {
  const { teamId } = await createTestTeam(db);
  await db.query("update agent.inbox_settings set mode = 'auto'");
  await saveConversationState(db, teamId, 55, { lastMessageId: 1, pendingNote: null, handedOff: false, pendingReply: ANSWER });
  const chat = chatApp({ messages: [question] });
  chat.teammate('Yes, we do.');
  await handleTurn(
    { db, encryptionKey: ENCRYPTION_KEY, appClientFor: chat.appClientFor, brain: answeringBrain().brain },
    { id: 'j1', data: { teamId, conversationId: 55, inboxId: 3 } },
  );
  expect(chat.replies()).toEqual(['Yes, we do.']);
});
