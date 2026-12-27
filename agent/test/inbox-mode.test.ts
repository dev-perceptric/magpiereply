import { NO_DRAFTING, QUIET_APP } from './helpers.js';
import { DEFAULTS } from '../src/train/types.js';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import type { AppClient } from '../src/chatwoot.js';
import type { BrainClient, BrainTurnRequest } from '../src/brain.js';
import type { Db } from '../src/db.js';
import { createHttpApp } from '../src/http.js';
import { handleTurn } from '../src/jobs/turn.js';
import { latestDraft } from '../src/repo.js';
import { saveSection } from '../src/train/sections.js';
import { publishTrain } from '../src/train/releases.js';
import { POLICY_DEFAULTS, ENCRYPTION_KEY, freshDb } from './helpers.js';

let db: Db;
const KEY = 'internal-key-that-is-at-least-32-chars';
const ACCOUNT_ID = 4;
const INBOX_ID = 3;
const CONVERSATION_ID = 55;
const BOT_ID = 7;
const OK = 200;
const INVALID = 422;

function app() {
  return createHttpApp({
    db,
    encryptionKey: ENCRYPTION_KEY,
    enqueueTurn: async () => true,
    healthCheck: async () => undefined,
    internal: {
      internalApiKey: KEY,
      publicUrl: 'https://agent.example.com',
      enqueueRead: async () => undefined,
      enqueueSync: async () => undefined,
      enqueueReplay: async () => undefined,
      enqueueQuestions: async () => undefined,
    },
  });
}

const call = (method: string, body?: unknown) => ({
  method,
  headers: { authorization: `Bearer ${KEY}`, 'content-type': 'application/json' },
  body: body === undefined ? undefined : JSON.stringify(body),
});

const setInboxMode = (mode: string) => app().request(`/internal/accounts/${ACCOUNT_ID}/inboxes/${INBOX_ID}`, call('PUT', { mode }));

async function teamId(): Promise<number> {
  return Number((await db.query('select id from agent.teams where account_id = $1', [ACCOUNT_ID])).rows[0].id);
}

function fakeApp(): (token: string) => AppClient {
  return () => ({
    getConversation: async () => ({
      id: CONVERSATION_ID,
      status: 'open',
      meta: { sender: { id: 9, name: 'Maya', email: 'maya@example.com' }, channel: 'Channel::WebWidget', hmac_verified: true },
    }),
    listMessages: async () => [{ id: 3, content: 'Do you ship to Canada?', message_type: 0, private: false, created_at: 3 }],
    createPrivateNote: async () => undefined,
    openConversation: async () => undefined,
    sendReply: async () => {
      throw new Error('a draft-mode turn never sends to the customer');
    },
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
}

function fakeBrain() {
  const requests: BrainTurnRequest[] = [];
  const brain: BrainClient = {
    runTurn: async request => {
      requests.push(request);
      return {
        matched: [],
        tool_results: [],
        usage: [],
        stopped: null,
        engine: 'magpie',
        reply: 'Yes, in 5 business days.',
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
  return { brain, requests };
}

const turn = async (brain: BrainClient) =>
  handleTurn(
    { db, encryptionKey: ENCRYPTION_KEY, appClientFor: fakeApp(), brain },
    { id: 'j1', data: { teamId: await teamId(), conversationId: CONVERSATION_ID, inboxId: INBOX_ID } },
  );

beforeEach(async () => {
  db ??= await freshDb();
  await db.query('truncate agent.teams restart identity cascade');
  await app().request(`/internal/accounts/${ACCOUNT_ID}/connect`, call('POST', { name: 'Acme', bot_id: BOT_ID, bot_token: 't', bot_secret: 's' }));
});

afterAll(async () => {
  await db?.end();
});

describe('a mode for each channel', () => {
  it('sets draft on one inbox', async () => {
    const response = await setInboxMode('draft');
    expect(response.status).toBe(OK);
    expect(await response.json()).toMatchObject({ inbox_id: INBOX_ID, mode: 'draft', audience: 'everyone' });
    const account = (await (await app().request(`/internal/accounts/${ACCOUNT_ID}`, call('GET'))).json()) as { inboxes: unknown };
    expect(account.inboxes).toMatchObject([{ inbox_id: INBOX_ID, mode: 'draft', audience: 'everyone' }]);
  });

  it('refuses auto for an inbox until the gate passes', async () => {
    await setInboxMode('draft');
    const response = await setInboxMode('auto');
    expect(response.status).toBe(INVALID);
    expect(((await response.json()) as { error: string }).error).toMatch(/replay test/i);
  });

  it('worker uses the inbox mode', async () => {
    await setInboxMode('off');
    const off = fakeBrain();
    await turn(off.brain);
    expect(off.requests).toHaveLength(0);
    expect((await db.query('select count(*)::int as n from agent.runs')).rows[0].n).toBe(0);

    await setInboxMode('draft');
    await turn(fakeBrain().brain);
    expect(await latestDraft(db, await teamId(), CONVERSATION_ID)).toMatchObject({ reply: 'Yes, in 5 business days.', status: 'pending' });
  });

  it('keeps an inbox on draft even when the account was on auto', async () => {
    await setInboxMode('draft');
    await db.query("update agent.teams set mode = 'auto'");
    await turn(fakeBrain().brain);
    expect(await latestDraft(db, await teamId(), CONVERSATION_ID)).toMatchObject({ status: 'pending' });
  });

  it('worker sends live Train settings', async () => {
    await setInboxMode('draft');
    const team = await teamId();
    const guidance = (text: string) => ({ items: [{ id: 'g1', category: 'other' as const, title: 'Text', text, enabled: true, ...POLICY_DEFAULTS }] });
    await saveSection(db, team, 'basics', { name: 'Pip', tone: 'warm', length: 'standard' }, null);
    const first = await saveSection(db, team, 'guidance', guidance('Published text.'), null);
    await publishTrain(db, team, { note: '', by: null });
    if (first === 'stale') throw new Error('first save was stale');
    await saveSection(db, team, 'guidance', guidance('Draft text.'), first.updatedAt);

    const { brain, requests } = fakeBrain();
    await turn(brain);
    expect(requests[0]!.train).toEqual({
      name: 'Pip',
      tone: 'warm',
      length: 'standard',
      guidance: [{ id: 'g1', category: 'other', title: 'Text', text: 'Published text.', ...POLICY_DEFAULTS }],
      escalation_guidance: [],
      agent: DEFAULTS.agent,
      consequential_tools: DEFAULTS.tools.consequential,
      customer_fields: [],
      observations: [],
      saved_replies: [],
      glossary: [],
      procedures: [],
      handoff_teams: [],
    });
  });
});

describe('an audience for each channel', () => {
  const put = (body: unknown) => app().request(`/internal/accounts/${ACCOUNT_ID}/inboxes/${INBOX_ID}`, call('PUT', body));

  it('sets the audience and keeps the mode', async () => {
    await setInboxMode('draft');
    const response = await put({ audience: 'signed_in' });
    expect(response.status).toBe(OK);
    expect(await response.json()).toMatchObject({ inbox_id: INBOX_ID, mode: 'draft', audience: 'signed_in' });
    const account = (await (await app().request(`/internal/accounts/${ACCOUNT_ID}`, call('GET'))).json()) as { inboxes: unknown };
    expect(account.inboxes).toMatchObject([{ inbox_id: INBOX_ID, mode: 'draft', audience: 'signed_in' }]);
  });

  it('a mode-only call keeps the audience', async () => {
    await put({ audience: 'visitors' });
    const response = await put({ mode: 'draft' });
    expect(await response.json()).toMatchObject({ inbox_id: INBOX_ID, mode: 'draft', audience: 'visitors' });
  });

  it('refuses a body with neither, and an unknown audience', async () => {
    const empty = await put({});
    expect(empty.status).toBe(INVALID);
    expect(((await empty.json()) as { error: string }).error).toBe('Pick what to change.');
    expect((await put({ audience: 'nobody' })).status).toBe(INVALID);
  });
});
