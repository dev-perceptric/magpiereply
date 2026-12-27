import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { saveChannelRules } from '../src/channel-rules.js';
import { createAppClient } from '../src/chatwoot.js';
import type { Db } from '../src/db.js';
import { createHttpApp } from '../src/http.js';
import { handleTurn } from '../src/jobs/turn.js';
import { findTeam, setInboxMode } from '../src/repo.js';
import { reserveStaffUse } from '../src/staff.js';
import { setMonthlyCap, setPlan } from '../src/trust.js';
import { answeringBrain, chatApp, createTestTeam, ENCRYPTION_KEY, freshDb, internalCall, INTERNAL_KEY } from './helpers.js';

// What a team's paid plan includes: the answers it counts, the AI work it covers and Magpie's help for staff.

let db: Db;
let teamId: number;
let accountId: number;
const CONVERSATION = 55;
const INBOX = 3;
const HANDS_OFF = { handoff: { team: null, reason: 'asked for a person' }, reply: "I'll get a teammate." };
const question = { id: 3, content: 'Do you ship to Canada?', message_type: 0 as const, private: false, created_at: 3 };

type Chat = ReturnType<typeof chatApp>;
const turn = (chat: Chat, { brain } = answeringBrain(), retryCount = 0) =>
  handleTurn({ db, encryptionKey: ENCRYPTION_KEY, appClientFor: chat.appClientFor, brain }, { id: 'j', data: { teamId, conversationId: CONVERSATION, inboxId: INBOX }, retryCount });

const http = () =>
  createHttpApp({
    db,
    encryptionKey: ENCRYPTION_KEY,
    enqueueTurn: async () => true,
    healthCheck: async () => undefined,
    internal: {
      internalApiKey: INTERNAL_KEY,
      publicUrl: 'https://agent.example.com',
      enqueueRead: async () => undefined,
      enqueueSync: async () => undefined,
      enqueueReplay: async () => undefined,
      enqueueQuestions: async () => undefined,
    },
  });
const send = (path: string, body: unknown, account = accountId, method = 'PUT') =>
  http().request(`/internal/accounts/${account}/${path}`, internalCall(method, body));
const cap = async () => (await findTeam(db, teamId))!.monthlyCapUsd;

beforeEach(async () => {
  db ??= await freshDb();
  await db.query('truncate agent.teams restart identity cascade');
  ({ teamId } = await createTestTeam(db, { inboxId: INBOX }));
  accountId = (await findTeam(db, teamId))!.accountId;
  await setInboxMode(db, teamId, INBOX, 'auto');
});
afterAll(async () => {
  await db?.end();
});

describe("a plan's AI conversations", () => {
  it('hands a new chat to people once they are used up, without asking the brain', async () => {
    const chat = chatApp({ messages: [question], meta: { plan_covers: false } });
    const { brain, requests } = answeringBrain();
    await turn(chat, { brain, requests });

    expect(requests).toHaveLength(0);
    expect(chat.replies()).toHaveLength(0);
    expect(chat.status).toBe('open');
    expect(chat.labels).toEqual(['needs-human']);
    expect(chat.notes()[0]).toContain('used up');
    expect((await db.query('select reason from agent.handoffs')).rows).toEqual([{ reason: 'plan_limit' }]);
    expect((await db.query('select outcome from agent.turns')).rows).toEqual([{ outcome: 'plan_limit' }]);
  });

  it("don't stop drafts, which don't use them", async () => {
    await setInboxMode(db, teamId, INBOX, 'draft');
    const chat = chatApp({ messages: [question], meta: { plan_covers: false } });
    const { brain, requests } = answeringBrain();
    await turn(chat, { brain, requests });
    expect(requests).toHaveLength(1);
  });

  it('count an answer', async () => {
    const chat = chatApp({ messages: [question], meta: { plan_covers: true } });
    await turn(chat);
    expect(chat.counted).toEqual([true]);
  });

  it.each(['', 'A teammate will pick this up shortly.'])("don't count a hand-off (the team's message: %s)", async message => {
    await saveChannelRules(db, teamId, INBOX, { handoff_message: message });
    const chat = chatApp({ messages: [question] });
    await turn(chat, answeringBrain(HANDS_OFF));
    expect(chat.replies()).toHaveLength(1);
    expect(chat.counted).toEqual([false]);
  });

  it.each([
    ['an answer', {}, true],
    ['a hand-off', HANDS_OFF, false],
  ])('are counted the same when %s goes out on a retry', async (_name, result, counts) => {
    const chat = chatApp({ messages: [question] });
    chat.failOnce = 'sendReply';
    await expect(turn(chat, answeringBrain(result))).rejects.toThrow('sendReply failed');
    await turn(chat, answeringBrain(result), 1);
    expect(chat.counted).toEqual([counts]);
  });

  it('are marked on the message the app gets', async () => {
    const bodies: Array<Record<string, unknown>> = [];
    const realFetch = globalThis.fetch;
    globalThis.fetch = (async (_url: string, init: RequestInit) => {
      bodies.push(JSON.parse(String(init.body)));
      return Response.json({});
    }) as typeof fetch;
    try {
      const app = createAppClient('https://app.example.com', 'key');
      await app.sendReply(1, 2, 'Yes.', [], true);
      await app.sendReply(1, 2, 'A teammate will help.');
    } finally {
      globalThis.fetch = realFetch;
    }
    expect(bodies[0]!.content_attributes).toEqual({ magpie_answer: true });
    expect(bodies[1]).not.toHaveProperty('content_attributes');
  });
});

describe('the AI work a plan covers', () => {
  const GROWTH = { ai_budget_usd: 120, staff_uses: 1000 };

  it('becomes the monthly limit, and changes with the plan', async () => {
    expect((await send('plan', GROWTH)).status).toBe(200);
    expect(await cap()).toBe(120);
    await send('plan', { ai_budget_usd: 40, staff_uses: 300 });
    expect(await cap()).toBe(40);
  });

  it('keeps a lower limit the team chose', async () => {
    await setMonthlyCap(db, teamId, 10);
    await send('plan', GROWTH);
    expect(await cap()).toBe(10);
  });

  it('gives a team that leaves its plan the usual limit back', async () => {
    await send('plan', { ai_budget_usd: 40, staff_uses: 300 });
    await send('plan', { ai_budget_usd: null, staff_uses: null });
    expect(await cap()).toBe(50);
    await setMonthlyCap(db, teamId, 200);
    await send('plan', { ai_budget_usd: null, staff_uses: null });
    expect(await cap()).toBe(200);
  });

  it("can't be raised by the team, only lowered", async () => {
    await send('plan', GROWTH);
    const refused = await send('caps', { monthly_cap_usd: 121, conversation_cap_usd: null });
    expect(refused.status).toBe(422);
    expect(((await refused.json()) as { error: string }).error).toContain('$120');
    expect((await send('cap', { monthly_cap_usd: 500 })).status).toBe(422);
    expect(await cap()).toBe(120);
    expect((await send('caps', { monthly_cap_usd: 60, conversation_cap_usd: null })).status).toBe(200);
    expect(await cap()).toBe(60);
  });

  it('is set when Magpie is connected, and refused for a team that is not', async () => {
    const connect = { name: 'New', bot_id: 9, bot_token: 'k', bot_secret: 's', plan: GROWTH };
    const connected = (await (await send('connect', connect, 999, 'POST')).json()) as { team_id: number };
    expect((await findTeam(db, connected.team_id))!.monthlyCapUsd).toBe(120);
    expect((await send('plan', GROWTH, 12_345)).status).toBe(409);
  });
});

describe("a plan's help for staff", () => {
  it('stops at its own number of uses', async () => {
    await setPlan(db, teamId, { budgetUsd: 40, staffUses: 1 });
    expect(await reserveStaffUse(db, teamId)).toHaveProperty('id');
    expect(await reserveStaffUse(db, teamId)).toEqual({ error: expect.stringContaining("this month's 1 uses") });
  });
});
