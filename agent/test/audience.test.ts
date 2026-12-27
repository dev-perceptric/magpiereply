import { NO_DRAFTING, QUIET_APP } from './helpers.js';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import type { AppClient, AppConversation } from '../src/chatwoot.js';
import type { BrainClient, BrainTurnRequest } from '../src/brain.js';
import type { Db } from '../src/db.js';
import { handleTurn, isSignedIn } from '../src/jobs/turn.js';
import { channelRules, saveChannelRules } from '../src/channel-rules.js';
import { getConversationState, listInboxes, setInboxMode } from '../src/repo.js';
import { createTestTeam, ENCRYPTION_KEY, freshDb } from './helpers.js';

let db: Db;
const INBOX_ID = 3;
const CONVERSATION_ID = 55;

const visitor: AppConversation = { id: CONVERSATION_ID, status: 'pending', meta: { sender: { id: 5 }, hmac_verified: false } };
const signedIn: AppConversation = { id: CONVERSATION_ID, status: 'pending', meta: { sender: { id: 5, identifier: 'u-1' }, hmac_verified: false } };

function setup(conversation: AppConversation) {
  const opened: number[] = [];
  const notes: string[] = [];
  const requests: BrainTurnRequest[] = [];
  const appClientFor = (): AppClient => ({
    getConversation: async () => conversation,
    listMessages: async () => [{ id: 3, content: 'Hello', message_type: 0, private: false, created_at: 3 }],
    createPrivateNote: async (_a, _c, content) => {
      notes.push(content);
    },
    openConversation: async (_a, conversationId) => {
      opened.push(conversationId);
    },
    sendReply: async () => undefined,
    sendVerificationEmail: async () => undefined,
    setConversationAttributes: async () => undefined,
    listConversationLabels: async () => [],
    setConversationLabels: async () => undefined,
    getContact: async () => ({ id: 5 }),
    getCompany: async () => ({ id: 1 }),
    listPortals: async () => [],
    listPublishedArticles: async () => [],
    listTeams: async () => [],
    assignTeam: async () => undefined,
    ...QUIET_APP,
    setPriority: async () => undefined,
  });
  const brain: BrainClient = {
    runTurn: async request => {
      requests.push(request);
      return {
        matched: [],
        tool_results: [],
        usage: [],
        stopped: null,
        engine: 'magpie',
        reply: 'Hi there.',
        sources: [],
        check: { passed: true, unsupported: [] },
        handoff_note: null,
        guard: { flagged: false },
        tools: [],
        proposals: [],
        handoff: null,
        seconds: 1,
        cost_usd: '0.00100',
        tokens: {},
      };
    },
    grade: async () => ({ verdict: 'same', reason: '', cost_usd: '0' }),
    detect: async () => ({ values: {}, cost_usd: '0' }),
    ...NO_DRAFTING,
    putKnowledge: async () => ({ articles: 0, pieces: 0 }),
  };
  return { appClientFor, brain, opened, notes, requests };
}

async function run(audience: 'everyone' | 'signed_in' | 'visitors', conversation: AppConversation) {
  const { teamId } = await createTestTeam(db, { accountId: 4 });
  await setInboxMode(db, teamId, INBOX_ID, 'draft');
  await saveChannelRules(db, teamId, INBOX_ID, { audience });
  const fake = setup(conversation);
  await handleTurn(
    { db, encryptionKey: ENCRYPTION_KEY, appClientFor: fake.appClientFor, brain: fake.brain },
    { id: 'j1', data: { teamId, conversationId: CONVERSATION_ID, inboxId: INBOX_ID } },
  );
  return { ...fake, teamId };
}

const stepOutput = async (name: string) => (await db.query('select output from agent.run_steps where name = $1', [name])).rows[0]?.output;

beforeEach(async () => {
  db ??= await freshDb();
  await db.query('truncate agent.teams restart identity cascade');
});

afterAll(async () => {
  await db?.end();
});

describe('isSignedIn', () => {
  it('is true for a verified widget or a non-empty identifier from a channel other than the widget', () => {
    expect(isSignedIn(visitor)).toBe(false);
    expect(isSignedIn(signedIn)).toBe(true);
    expect(isSignedIn({ id: 1, meta: { hmac_verified: true } })).toBe(true);
    expect(isSignedIn({ id: 1, meta: { channel: 'Channel::Api', sender: { identifier: 'u-1' } } })).toBe(true);
    expect(isSignedIn({ id: 1, meta: { sender: { identifier: '' } } })).toBe(false);
  });

  it('is false for a widget visitor who sent an identifier without the identity check', () => {
    expect(isSignedIn({ id: 1, meta: { channel: 'Channel::WebWidget', sender: { identifier: 'u-1' }, hmac_verified: false } })).toBe(false);
    expect(isSignedIn({ id: 1, meta: { channel: 'Channel::WebWidget', sender: { identifier: 'u-1' }, hmac_verified: true } })).toBe(true);
  });
});

describe('audience on a channel', () => {
  it('a visitor on a signed-in-only channel goes to people', async () => {
    const { requests, opened, notes, teamId } = await run('signed_in', visitor);
    expect(requests).toHaveLength(0);
    expect(opened).toEqual([CONVERSATION_ID]);
    expect(notes).toEqual([]);
    expect(await stepOutput('skip')).toEqual({ reason: 'audience', audience: 'signed_in' });
    expect(await getConversationState(db, teamId, CONVERSATION_ID)).toMatchObject({ lastMessageId: 3, handedOff: true });
  });

  it('a signed-in customer on a visitors-only channel goes to people', async () => {
    const { requests, opened } = await run('visitors', signedIn);
    expect(requests).toHaveLength(0);
    expect(opened).toEqual([CONVERSATION_ID]);
    expect(await stepOutput('skip')).toEqual({ reason: 'audience', audience: 'visitors' });
  });

  it('a conversation that is already open is not opened again', async () => {
    const { opened } = await run('signed_in', { ...visitor, status: 'open' });
    expect(opened).toEqual([]);
  });

  it('everyone answers both', async () => {
    expect((await run('everyone', visitor)).requests).toHaveLength(1);
    await db.query('truncate agent.teams restart identity cascade');
    expect((await run('everyone', signedIn)).requests).toHaveLength(1);
  });

  it('signed-in customers on a signed-in channel and visitors on a visitors channel are answered', async () => {
    expect((await run('signed_in', signedIn)).requests).toHaveLength(1);
    await db.query('truncate agent.teams restart identity cascade');
    expect((await run('visitors', visitor)).requests).toHaveLength(1);
  });
});

describe('audience repo', () => {
  it('creates the row off when missing and keeps the mode when set later', async () => {
    const { teamId } = await createTestTeam(db, { accountId: 4 });
    expect((await channelRules(db, teamId, INBOX_ID)).audience).toBe('everyone');
    await saveChannelRules(db, teamId, INBOX_ID, { audience: 'visitors' });
    expect((await channelRules(db, teamId, INBOX_ID)).audience).toBe('visitors');
    await setInboxMode(db, teamId, INBOX_ID, 'draft');
    await saveChannelRules(db, teamId, INBOX_ID, { audience: 'signed_in' });
    expect(await listInboxes(db, teamId)).toMatchObject([{ inbox_id: INBOX_ID, mode: 'draft', audience: 'signed_in' }]);
  });
});
