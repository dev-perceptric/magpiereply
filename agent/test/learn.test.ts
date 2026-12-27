import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { listAnswers, saveRun, settledQuestions, startRun } from '../src/answers/store.js';
import type { BrainAnswersRequest, BrainAnswersResult, BrainLearned } from '../src/brain.js';
import { AppApiError, type AppClient } from '../src/chatwoot.js';
import { gapsIn, learnFromReply, recordGap } from '../src/content.js';
import type { Db } from '../src/db.js';
import { createHttpApp } from '../src/http.js';
import { learnFromChats } from '../src/jobs/learn.js';
import { listQuestions } from '../src/questions.js';
import { monthSpend, setFlag, setMonthlyCap } from '../src/trust.js';
import { answeringBrain, chatApp, createTestTeam, ENCRYPTION_KEY, freshDb, internalApp, internalCall, signedHeaders } from './helpers.js';

// Questions from chats the content didn't cover, joined into the one list on the Answers page.

let db: Db;
let teamId: number;
let hook: { hookId: string; secret: string };
const ACCOUNT_ID = 1;
const INBOX = 3;
const WRAP = { question: 'Do you offer gift wrap?', topic: 'Gift wrap', live: false, money: false };
const enqueueSync = vi.fn(async () => undefined);

const call = (method: string, path: string, body?: unknown) =>
  internalApp(db, { enqueueSync }).request(`/internal/accounts/${ACCOUNT_ID}${path}`, internalCall(method, body));
const answers = () => listAnswers(db, teamId);
const makeDue = () => db.query("update agent.gaps set learn_at = now() - interval '1 minute' where learn_at is not null");

type Learned = Partial<BrainLearned>[] | ((known: Array<{ id: number; question: string }>) => Partial<BrainLearned>[]);

// Reads every chat that is due. `learned` is what the brain says about each one, in order.
async function learn(learned: Learned, options: { recheck?: BrainAnswersResult['questions']; app?: AppClient } = {}) {
  await makeDue();
  const chat = chatApp({ messages: [] });
  chat.customer('Do you gift wrap?');
  chat.teammate('Yes Maya, $5.');
  const asked: any[] = [];
  const rechecks: BrainAnswersRequest[] = [];
  const { brain } = answeringBrain(undefined, {
    learn: async request => {
      asked.push(request);
      const items = typeof learned === 'function' ? learned(request.known) : learned;
      return { chats: request.chats.map((item, index) => ({ id: item.id, known_id: null, group: null, team_answer: '', ...items[index] })), cost_usd: '0.01' };
    },
    answers: async request => {
      rechecks.push(request);
      return { questions: options.recheck ?? [], cost_usd: '0.02' };
    },
  });
  const refreshVoice = vi.fn(async () => undefined);
  await learnFromChats({ db, encryptionKey: ENCRYPTION_KEY, appClientFor: () => options.app ?? chat.appClientFor(), brain, refreshVoice });
  return { asked, rechecks, refreshVoice };
}

async function missed(...conversationIds: number[]) {
  for (const conversationId of conversationIds) await recordGap(db, teamId, { conversationId, runId: 1, question: 'gift wrap?' });
}

beforeEach(async () => {
  db ??= await freshDb();
  await db.query('truncate agent.teams restart identity cascade');
  await db.query('delete from agent.flags');
  const team = await createTestTeam(db, { accountId: ACCOUNT_ID, inboxId: INBOX });
  teamId = team.teamId;
  hook = team;
  vi.clearAllMocks();
});
afterAll(async () => {
  await db?.end();
});

describe('learning from chats', () => {
  it('joins chats that ask the same and suggests what the teammate said', async () => {
    await missed(7, 8);
    const { asked, rechecks } = await learn([
      { group: 'c1', ...WRAP, team_answer: 'Yes, for $5.' },
      { group: 'c1', ...WRAP },
    ]);
    expect(asked[0].chats[0].history).toEqual([
      { role: 'customer', content: 'Do you gift wrap?' },
      { role: 'agent', content: 'Yes Maya, $5.' },
    ]);
    expect(await answers()).toEqual([
      expect.objectContaining({
        ...{ question: WRAP.question, topic: WRAP.topic, kind: 'missing', asked: 2, ask: true, wrong: false, chats: [8, 7] },
        options: [{ answer: 'Yes, for $5.', title: '', url: null, conversation_id: 7 }],
      }),
    ]);
    // The content is asked once more before a person is.
    expect(rechecks[0]!.recheck).toEqual([{ question: WRAP.question, topic: WRAP.topic }]);
    expect(await monthSpend(db, teamId)).toBeCloseTo(0.03);

    // Read once. The next chat about it only adds to the count.
    await missed(9);
    const next = await learn(known => [{ known_id: known[0]!.id }]);
    expect(next.asked[0].chats).toHaveLength(1);
    expect(next.rechecks).toEqual([]);
    expect(await answers()).toEqual([expect.objectContaining({ asked: 3 })]);
  });

  it('leaves the list to the content when the content says it', async () => {
    await missed(7);
    const found = { ...WRAP, kind: 'found' as const, answer: 'Yes, $5.', asked: 0, sources: [{ title: 'Gifts', url: null, passage: 'Wrap is $5.' }], options: [] };
    const { refreshVoice } = await learn([{ group: 'c1', ...WRAP }], { recheck: [found] });
    expect(await answers()).toEqual([expect.objectContaining({ kind: 'found', answer: 'Yes, $5.', ask: false, asked: 1 })]);
    expect(refreshVoice).toHaveBeenCalledWith(teamId);
  });

  it('learns from a chat a teammate answered, and keeps none of its words', async () => {
    const app = createHttpApp({ db, encryptionKey: ENCRYPTION_KEY, enqueueTurn: async () => true, healthCheck: async () => undefined });
    const reply = async (conversation: number, inbox: number) => {
      const body = JSON.stringify({
        ...{ account: { id: ACCOUNT_ID }, event: 'message_created', id: 300, message_type: 'outgoing', private: false, sender: { type: 'user' } },
        ...{ content: 'Yes Maya, $5.', conversation: { id: conversation }, inbox: { id: inbox } },
      });
      await app.request(`/hooks/magpie/${hook.hookId}`, { method: 'POST', body, headers: signedHeaders(hook.secret, body) });
    };
    await reply(7, INBOX);
    await reply(7, INBOX);
    await reply(8, 99); // Magpie isn't on in this channel.
    expect((await db.query('select conversation_id::int, source, question from agent.gaps')).rows).toEqual([{ conversation_id: 7, source: 'person', question: '' }]);
    // It isn't something Magpie missed, so the chat shows no training card.
    expect(await gapsIn(db, teamId, 7)).toEqual([]);

    await learn([{ group: 'c1', ...WRAP, team_answer: 'Yes, for $5.' }]);
    expect((await answers())[0]!.options).toHaveLength(1);
    await reply(7, INBOX);
    expect((await db.query('select answer, learn_at from agent.gaps')).rows).toEqual([{ answer: null, learn_at: null }]);
  });

  it('waits an hour, so a teammate has time to answer', async () => {
    await missed(7);
    const { rows } = await db.query("select learn_at > now() + interval '55 minutes' as later from agent.gaps");
    expect(rows).toEqual([{ later: true }]);
  });

  it('reads a missed question again when the answer comes later', async () => {
    await missed(7);
    await learn([{ group: 'c1', ...WRAP }]);
    await learnFromReply(db, teamId, 7, 'Yes, $5.', true);
    await learn(known => [{ known_id: known[0]!.id, team_answer: 'Yes, for $5.' }]);
    expect(await answers()).toEqual([expect.objectContaining({ asked: 1, options: [expect.objectContaining({ answer: 'Yes, for $5.' })] })]);
  });

  it('skips chats without a question, and ones that were deleted', async () => {
    await missed(7);
    await learn([{}]);
    await missed(8);
    const gone = { listMessages: async () => Promise.reject(new AppApiError('gone', 404)) } as unknown as AppClient;
    expect((await learn([], { app: gone })).asked).toEqual([]);
    expect(await answers()).toEqual([]);
    expect((await db.query('select 1 from agent.gaps where learn_at is not null')).rowCount).toBe(0);
  });

  it('tries again later when the app is down', async () => {
    await missed(7);
    const down = { listMessages: async () => Promise.reject(new AppApiError('down', 502)) } as unknown as AppClient;
    await learn([], { app: down });
    expect((await db.query('select 1 from agent.gaps where learn_at > now()')).rowCount).toBe(1);
  });

  it('leaves the last part of the monthly limit for customers, and stops when everything is paused', async () => {
    await missed(7);
    await setMonthlyCap(db, teamId, 10);
    await db.query("insert into agent.usage (team_id, kind, cost_usd) values ($1, 'staff', 8)", [teamId]);
    expect((await learn([{ group: 'c1', ...WRAP }])).asked).toEqual([]);
    await setMonthlyCap(db, teamId, 100);
    await setFlag(db, 'all_paused', true);
    expect((await learn([{ group: 'c1', ...WRAP }])).asked).toEqual([]);
    await setFlag(db, 'all_paused', false);
    expect((await learn([{ group: 'c1', ...WRAP }])).asked).toHaveLength(1);
  });
});

describe('a wrong answer', () => {
  const report = (conversationId = 7) => call('POST', `/conversations/${conversationId}/gaps`, { question: 'gift wrap?', reply: 'Gift wrap is free.' });

  it('opens an answer the team already had, and can be kept as a test', async () => {
    await missed(6);
    await learn([{ group: 'c1', ...WRAP }]);
    const [open] = await answers();
    await call('POST', `/answers/${open!.id}/answer`, { answer: 'It is free.' });
    expect((await gapsIn(db, teamId, 6))).toEqual([]);

    expect((await report()).status).toBe(204);
    const { asked } = await learn(known => [{ known_id: known[0]!.id }]);
    expect(asked[0].chats[0].wrong_reply).toBe('Gift wrap is free.');
    expect(await answers()).toEqual([expect.objectContaining({ id: open!.id, kind: 'missing', wrong: true, ask: true, answer: 'It is free.', asked: 2 })]);

    const saved = await call('POST', `/answers/${open!.id}/answer`, { answer: 'It costs $5.', test: true });
    expect(saved.status).toBe(200);
    expect(await answers()).toEqual([expect.objectContaining({ kind: 'answered', wrong: false, answer: 'It costs $5.' })]);
    expect(await listQuestions(db, teamId)).toEqual([expect.objectContaining({ question: WRAP.question, expected: 'It costs $5.' })]);
  });

  it('goes back to how it was when the answer turns out to be right', async () => {
    await missed(6);
    const found = { ...WRAP, kind: 'found' as const, answer: 'Yes, $5.', asked: 0, sources: [{ title: 'Gifts', url: null, passage: 'Wrap is $5.' }], options: [] };
    await learn([{ group: 'c1', ...WRAP }], { recheck: [found] });
    await report();
    await learn(known => [{ known_id: known[0]!.id }]);
    const [wrong] = await answers();
    expect(wrong).toMatchObject({ kind: 'missing', wrong: true });
    await call('POST', `/answers/${wrong!.id}/skip`);
    expect(await answers()).toEqual([expect.objectContaining({ kind: 'found', wrong: false, answer: 'Yes, $5.' })]);
  });

  it('reaches the list even when the question was hard to read, and is not checked away by the content', async () => {
    await report();
    const { rechecks } = await learn([{}]);
    expect(await answers()).toEqual([expect.objectContaining({ question: 'gift wrap?', kind: 'missing', wrong: true, ask: true })]);
    expect(rechecks).toEqual([]);
  });
});

describe('a suggestion from a teammate', () => {
  it('waits on the Answers page under their name, in their own words', async () => {
    await missed(7);
    const [gap] = await gapsIn(db, teamId, 7);
    const suggestion = { question: 'Gift wrap?', answer: 'Yes. It is $5.', by: 'Ana' };
    expect((await call('POST', `/conversations/8/gaps/${gap!.id}/suggest`, suggestion)).status).toBe(404);
    expect((await call('POST', `/conversations/7/gaps/${gap!.id}/suggest`, { ...suggestion, answer: ' ' })).status).toBe(422);
    expect((await call('POST', `/conversations/7/gaps/${gap!.id}/suggest`, suggestion)).status).toBe(204);
    const { asked } = await learn([{ group: 'c1', ...WRAP, team_answer: 'Changed words.' }]);
    expect(asked[0].chats[0].history).toEqual([
      { role: 'customer', content: 'Gift wrap?' },
      { role: 'agent', content: 'Yes. It is $5.' },
    ]);
    expect((await answers())[0]!.options).toEqual([{ answer: 'Yes. It is $5.', title: 'Ana', url: null, conversation_id: 7 }]);
  });

  it('answers the listed question when an admin saves it from the chat', async () => {
    await missed(7, 8);
    await learn([{ group: 'c1', ...WRAP }, { group: 'c1', ...WRAP }]);
    const [gap] = await gapsIn(db, teamId, 7);
    expect((await call('POST', '/snippets', { title: 'Gift wrap', body: 'It costs $5.', gap_id: gap!.id })).status).toBe(204);
    expect(await answers()).toEqual([expect.objectContaining({ kind: 'answered', answer: 'It costs $5.', ask: false })]);
    expect((await db.query("select 1 from agent.gaps where status = 'done'")).rowCount).toBe(2);
    expect(enqueueSync).toHaveBeenCalledWith(teamId);
  });
});

it('a new search keeps questions that came from chats', async () => {
  await missed(7);
  await learn([{ group: 'c1', ...WRAP }]);
  await db.query("insert into agent.answers (team_id, question, topic, kind) values ($1, 'Old guess?', 'Topic', 'missing')", [teamId]);
  expect(await settledQuestions(db, teamId)).toEqual([WRAP.question]);
  await saveRun(db, teamId, (await startRun(db, teamId, { usageId: 1, input: {} }))!, []);
  expect((await answers()).map(answer => answer.question)).toEqual([WRAP.question]);
});
