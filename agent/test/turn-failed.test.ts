import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { AppApiError } from '../src/chatwoot.js';
import type { Db } from '../src/db.js';
import { giveFailedTurnToPeople } from '../src/jobs/turn-failed.js';
import { handleTurn } from '../src/jobs/turn.js';
import { getConversationState, saveConversationState } from '../src/repo.js';
import { answeringBrain, chatApp, createTestTeam, ENCRYPTION_KEY, freshDb } from './helpers.js';

let db: Db;

beforeEach(async () => {
  db ??= await freshDb();
  await db.query('truncate agent.teams restart identity cascade');
});

afterAll(async () => {
  await db?.end();
});

const question = { id: 1, content: 'Where is my order?', message_type: 0, private: false, created_at: 1 };
const job = (teamId: number) => ({ teamId, conversationId: 55, inboxId: 3 });

describe('a turn that failed on every try', () => {
  it('opens the chat for the team, says why once, and keeps Magpie out of it', async () => {
    const { teamId } = await createTestTeam(db);
    const chat = chatApp({ messages: [question] });
    const deps = { db, encryptionKey: ENCRYPTION_KEY, appClientFor: chat.appClientFor };

    await giveFailedTurnToPeople(deps, job(teamId));
    await giveFailedTurnToPeople(deps, job(teamId));

    expect(chat.status).toBe('open');
    expect(chat.notes()).toEqual(["Magpie couldn't answer this because of a technical problem, so a person needs to reply."]);
    expect(await getConversationState(db, teamId, 55)).toMatchObject({ withPeople: true, handedOff: true, pendingNote: null });
  });

  it('puts a reply that could not be sent in the note, and never sends it later', async () => {
    const { teamId } = await createTestTeam(db);
    await db.query("update agent.inbox_settings set mode = 'auto'");
    await saveConversationState(db, teamId, 55, { lastMessageId: 1, pendingNote: null, handedOff: false, pendingReply: 'It ships Monday.' });
    const chat = chatApp({ messages: [question] });
    const deps = { db, encryptionKey: ENCRYPTION_KEY, appClientFor: chat.appClientFor };

    await giveFailedTurnToPeople(deps, job(teamId));
    chat.teammate('Sorry for the wait, it ships today.');
    chat.customer('Thanks!');
    await handleTurn({ ...deps, brain: answeringBrain().brain }, { id: 'j2', data: job(teamId) });

    expect(chat.notes()).toEqual([expect.stringContaining('It ships Monday.')]);
    expect(chat.replies()).toEqual(['Sorry for the wait, it ships today.']);
  });

  it('posts the note on the next try when the app failed in between', async () => {
    const { teamId } = await createTestTeam(db);
    const chat = chatApp({ messages: [question] });
    const deps = { db, encryptionKey: ENCRYPTION_KEY, appClientFor: chat.appClientFor };
    const noteFails = { ...chat.app, createPrivateNote: async () => Promise.reject(new Error('app down')) };

    await expect(giveFailedTurnToPeople({ ...deps, appClientFor: () => noteFails }, job(teamId))).rejects.toThrow('app down');
    await giveFailedTurnToPeople(deps, job(teamId));

    expect(chat.notes()).toHaveLength(1);
  });

  it('leaves a chat alone when it was answered in the meantime', async () => {
    const { teamId } = await createTestTeam(db);
    const chat = chatApp({ messages: [question, { ...question, id: 2, content: 'It ships today.', message_type: 1 }] });

    await giveFailedTurnToPeople({ db, encryptionKey: ENCRYPTION_KEY, appClientFor: chat.appClientFor }, job(teamId));

    expect(chat.status).toBe('pending');
    expect(chat.notes()).toEqual([]);
  });

  it('has nothing to do when the chat was deleted', async () => {
    const { teamId } = await createTestTeam(db);
    const gone = { ...chatApp({ messages: [] }).app, getConversation: async () => Promise.reject(new AppApiError('gone', 404)) };

    await expect(giveFailedTurnToPeople({ db, encryptionKey: ENCRYPTION_KEY, appClientFor: () => gone }, job(teamId))).resolves.toBeUndefined();
  });
});

describe('a reply the app saved but never confirmed', () => {
  it('goes to the customer once', async () => {
    const { teamId } = await createTestTeam(db);
    await db.query("update agent.inbox_settings set mode = 'auto'");
    const chat = chatApp({ messages: [question] });
    // The app saves the message, and its answer is lost on the way back.
    const timesOut = {
      ...chat.app,
      sendReply: async (...args: Parameters<typeof chat.app.sendReply>) => {
        await chat.app.sendReply(...args);
        throw new Error('The operation was aborted due to timeout');
      },
    };
    const deps = { db, encryptionKey: ENCRYPTION_KEY, brain: answeringBrain().brain };
    const turn = { id: 'j1', data: job(teamId) };

    await expect(handleTurn({ ...deps, appClientFor: () => timesOut }, turn)).rejects.toThrow('timeout');
    await handleTurn({ ...deps, appClientFor: chat.appClientFor }, { ...turn, retryCount: 1 });

    expect(chat.replies()).toEqual(['Yes, we ship to Canada.']);
    expect((await db.query('select status, sent_by from agent.drafts')).rows).toEqual([{ status: 'sent', sent_by: 'magpie' }]);
    expect(await getConversationState(db, teamId, 55)).toMatchObject({ pendingReply: null, autoReplies: 1 });
  });
});
