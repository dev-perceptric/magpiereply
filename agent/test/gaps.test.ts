import { NO_DRAFTING, QUIET_APP } from './helpers.js';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import type { AppClient } from '../src/chatwoot.js';
import type { BrainClient, BrainTurnReply } from '../src/brain.js';
import { answerGap, closeGap, listGaps, recordGap } from '../src/content.js';
import type { Db } from '../src/db.js';
import { createHttpApp } from '../src/http.js';
import { handleTurn } from '../src/jobs/turn.js';
import { createTestTeam, ENCRYPTION_KEY, freshDb, signedHeaders } from './helpers.js';

let db: Db;
let teamId: number;
let hookId: string;
let secret: string;

beforeEach(async () => {
  db ??= await freshDb();
  await db.query('truncate agent.teams restart identity cascade');
  ({ teamId, hookId, secret } = await createTestTeam(db));
});

afterAll(async () => {
  await db?.end();
});

function turnDeps(result: Partial<BrainTurnReply>, messages: Array<{ id: number; content: string }>) {
  const appClientFor = (): AppClient => ({
    getConversation: async () => ({ id: 55, status: 'open', meta: { sender: { id: 9, name: 'Maya' }, channel: 'Channel::WebWidget' } }),
    listMessages: async () => messages.map(message => ({ ...message, message_type: 0, private: false, created_at: message.id })),
    createPrivateNote: async () => undefined,
    openConversation: async () => undefined,
    sendReply: async () => undefined,
    sendVerificationEmail: async () => undefined,
    setConversationAttributes: async () => undefined,
    listConversationLabels: async () => [],
    setConversationLabels: async () => undefined,
    getContact: async () => ({ id: 9 }),
    getCompany: async () => ({ id: 1 }),
    listPortals: async () => [],
    listPublishedArticles: async () => [],
    listTeams: async () => [],
    assignTeam: async () => undefined,
    ...QUIET_APP,
    setPriority: async () => undefined,
  });
  const brain: BrainClient = {
    runTurn: async () => ({
      matched: [],
      tool_results: [],
      usage: [],
      stopped: null,
      engine: 'magpie',
      reply: null,
      sources: [],
      check: null,
      handoff_note: null,
      tools: [],
      proposals: [],
      handoff: { reason: 'unknown', team: 'Support' },
      seconds: 1,
      cost_usd: '0',
      tokens: {},
      ...result,
    }),
    grade: async () => ({ verdict: 'same', reason: '', cost_usd: '0' }),
    detect: async () => ({ values: {}, cost_usd: '0' }),
    ...NO_DRAFTING,
    putKnowledge: async () => ({ articles: 0, pieces: 0 }),
  };
  return { db, encryptionKey: ENCRYPTION_KEY, appClientFor, brain };
}

const job = (id: string) => ({ id, data: { teamId, conversationId: 55 } });

describe('gaps from turns', () => {
  it('a handoff with no sources records the question once', async () => {
    await handleTurn(turnDeps({}, [{ id: 3, content: 'Can I pay with crypto?' }]), job('a'));
    await handleTurn(turnDeps({}, [{ id: 3, content: 'Can I pay with crypto?' }, { id: 4, content: 'Hello?' }]), job('b'));
    expect(await listGaps(db, teamId)).toEqual([expect.objectContaining({ conversationId: 55, question: 'Can I pay with crypto?', answer: null })]);
  });

  it('a reply with no sources is a gap', async () => {
    await handleTurn(turnDeps({ reply: null, handoff: null }, [{ id: 3, content: 'Question one' }]), job('a'));
    expect((await listGaps(db, teamId)).map(gap => gap.question)).toEqual(['Question one']);
  });

  it('a reply that used a source is not a gap', async () => {
    const source = { id: 'a', title: 'Refunds', url: null };
    await handleTurn(turnDeps({ reply: 'Card only.', handoff: null, sources: [source] }, [{ id: 3, content: 'Refunds?' }]), job('a'));
    expect(await listGaps(db, teamId)).toEqual([]);
  });

  it('a handoff that still cites a source is not a gap', async () => {
    const source = { id: 'a', title: 'Refunds', url: null };
    await handleTurn(turnDeps({ reply: 'Card only.', sources: [source] }, [{ id: 3, content: 'Refunds?' }]), job('a'));
    expect(await listGaps(db, teamId)).toEqual([]);
  });
});

describe('gap functions', () => {
  it('cuts the question to 1,000 characters', async () => {
    await recordGap(db, teamId, { conversationId: 7, runId: 1, question: 'q'.repeat(1500) });
    expect((await listGaps(db, teamId))[0]!.question).toHaveLength(1000);
  });

  it('answers once, only while open', async () => {
    await recordGap(db, teamId, { conversationId: 7, runId: 1, question: 'Crypto?' });
    await answerGap(db, teamId, 7, 'a'.repeat(6000));
    await answerGap(db, teamId, 7, 'second');
    expect((await listGaps(db, teamId))[0]!.answer).toHaveLength(5000);
  });

  it('lists open gaps newest first, 50 at most', async () => {
    for (let id = 1; id <= 55; id += 1) await recordGap(db, teamId, { conversationId: id, runId: 1, question: `q${id}` });
    const gaps = await listGaps(db, teamId);
    expect(gaps).toHaveLength(50);
    expect(gaps[0]!.question).toBe('q55');
  });

  it('closes a gap of this team only', async () => {
    await recordGap(db, teamId, { conversationId: 7, runId: 1, question: 'Crypto?' });
    const id = (await listGaps(db, teamId))[0]!.id;
    const other = (await createTestTeam(db, { accountId: 2 })).teamId;
    expect(await closeGap(db, other, id, 'dismissed')).toBe(false);
    expect(await closeGap(db, teamId, id, 'dismissed')).toBe(true);
    expect(await closeGap(db, teamId, id, 'dismissed')).toBe(false);
    expect(await listGaps(db, teamId)).toEqual([]);
  });
});

describe('the teammate reply', () => {
  it('becomes the gap answer', async () => {
    await recordGap(db, teamId, { conversationId: 7, runId: 1, question: 'Can I pay with crypto?' });
    const app = createHttpApp({ db, encryptionKey: ENCRYPTION_KEY, enqueueTurn: async () => true, healthCheck: async () => undefined });
    const body = JSON.stringify({
      account: { id: 1 },
      event: 'message_created',
      id: 300,
      message_type: 'outgoing',
      private: false,
      sender: { type: 'user' },
      content: 'Not yet, card only.',
      conversation: { id: 7 },
      inbox: { id: 3 },
    });
    await app.request(`/hooks/chatwoot/${hookId}`, { method: 'POST', body, headers: signedHeaders(secret, body) });
    expect((await listGaps(db, teamId))[0]!.answer).toBe('Not yet, card only.');
  });
});
