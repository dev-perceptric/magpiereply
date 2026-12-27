import type { GuidanceItem } from '../src/train/types.js';
import { createHmac, randomBytes } from 'node:crypto';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import type { BrainClient, BrainTurnReply, BrainTurnRequest } from '../src/brain.js';
import type { AppClient, AppConversation, AppMessage, ShownSource } from '../src/chatwoot.js';
import type { AppContact } from '../src/train/customer-data.js';
import { createDb, migrate, type Db } from '../src/db.js';
import { encrypt, hashHookId, newHookId } from '../src/crypto.js';
import { enableInbox, upsertTeam } from '../src/repo.js';
import { TEST_DATABASE_URL } from './global-setup.js';
import { createHttpApp } from '../src/http.js';
import type { InternalDeps } from '../src/internal.js';

export const ENCRYPTION_KEY = randomBytes(32).toString('base64');

export async function freshDb(): Promise<Db> {
  const db = createDb(TEST_DATABASE_URL);
  await migrate(db);
  await db.query('truncate agent.teams restart identity cascade');
  return db;
}

export async function createTestTeam(db: Db, options: { accountId?: number; inboxId?: number } = {}) {
  const hookId = newHookId();
  const secret = 'bot-signing-secret';
  const teamId = await upsertTeam(db, {
    accountId: options.accountId ?? 1,
    name: 'Acme',
    hookIdHash: hashHookId(hookId),
    botId: 7,
    botTokenEnc: encrypt('bot-api-key', ENCRYPTION_KEY),
    botSecretEnc: encrypt(secret, ENCRYPTION_KEY),
  });
  await enableInbox(db, teamId, options.inboxId ?? 3);
  return { teamId, hookId, secret };
}

export function signedHeaders(secret: string, body: string, timestamp = Math.floor(Date.now() / 1000)) {
  const signature = createHmac('sha256', secret).update(`${timestamp}.${body}`).digest('hex');
  return {
    'content-type': 'application/json',
    'x-chatwoot-timestamp': String(timestamp),
    'x-chatwoot-signature': `sha256=${signature}`,
  };
}

export function customerMessageEvent(overrides: Record<string, unknown> = {}) {
  return {
    event: 'message_created',
    id: 101,
    message_type: 'incoming',
    private: false,
    content: 'I was charged twice for March',
    account: { id: 1 },
    inbox: { id: 3 },
    conversation: { id: 55 },
    ...overrides,
  };
}

export const INTERNAL_KEY = 'internal-key-that-is-at-least-32-chars';

// The HTTP app with only the internal routes' dependencies filled in.
export function internalApp(db: Db, extra: Partial<InternalDeps> = {}) {
  return createHttpApp({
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
      ...extra,
    },
  });
}

export const internalCall = (method: string, body?: unknown) => ({
  method,
  headers: { authorization: `Bearer ${INTERNAL_KEY}`, 'content-type': 'application/json' },
  body: body === undefined ? undefined : JSON.stringify(body),
});

// The Policy fields a guidance item written before Policies has no value for.
export const POLICY_DEFAULTS: Pick<
  GuidanceItem,
  'when' | 'weight' | 'priority' | 'labels' | 'links' | 'observation_ids' | 'saved_reply_ids' | 'raise_effort' | 'review_tools'
> = { when: '', weight: 'medium', priority: 0, labels: [], links: [], observation_ids: [], saved_reply_ids: [], raise_effort: false, review_tools: false };

// The brain's drafting calls, for test brains that never draft.
// An app that remembers: what Magpie sends joins the conversation, and opening or closing it sticks.
export function chatApp(start: { messages: AppMessage[]; status?: string; meta?: Partial<AppConversation['meta']> }) {
  const chat = {
    status: start.status ?? 'pending',
    messages: [...start.messages],
    labels: [] as string[],
    // What was sent along with each reply.
    sources: [] as ShownSource[][],
    // Whether each reply was marked as an answer, which plans count.
    counted: [] as boolean[],
    contact: { id: 9 } as AppContact,
    // The files behind attachments, by attachment id. The app can't open any other.
    files: {} as Record<number, { data: Uint8Array<ArrayBuffer>; type: string }>,
    meta: { sender: { id: 9, name: 'Maya', email: 'maya@example.com' }, channel: 'Channel::WebWidget', hmac_verified: true, ...start.meta },
    // Set to make the next call of that name fail once.
    failOnce: null as keyof AppClient | null,
    notes: () => chat.messages.filter(message => message.private).map(message => message.content),
    replies: () => chat.messages.filter(message => !message.private && message.message_type === 1).map(message => message.content),
    customer: (content: string | null, attachments: AppMessage['attachments'] = []) => add(content, { message_type: 0, attachments }),
    teammate: (content: string) => add(content, { message_type: 1, sender: { id: 4, type: 'user' } }),
  };
  const add = (content: string | null, extra: Partial<AppMessage>) => {
    const id = Math.max(0, ...chat.messages.map(message => message.id)) + 1;
    chat.messages.push({ id, content, message_type: 1, private: false, created_at: id, ...extra });
  };
  const bot = { id: 7, type: 'agent_bot' };
  const mayFail = (name: keyof AppClient) => {
    if (chat.failOnce !== name) return;
    chat.failOnce = null;
    throw new Error(`${name} failed`);
  };
  const app: AppClient = {
    getConversation: async () => ({ id: 55, status: chat.status, meta: chat.meta }),
    listMessages: async () => chat.messages.slice(-20),
    createPrivateNote: async (_account, _conversation, content) => add(content, { private: true, sender: bot }),
    openConversation: async () => {
      mayFail('openConversation');
      chat.status = 'open';
    },
    resolveConversation: async () => {
      mayFail('resolveConversation');
      chat.status = 'resolved';
    },
    sendReply: async (_account, _conversation, content, sources = [], isAnswer = false) => {
      mayFail('sendReply');
      chat.sources.push(sources);
      chat.counted.push(isAnswer);
      add(content, { sender: bot });
    },
    sendVerificationEmail: async () => undefined,
    setConversationAttributes: async () => undefined,
    listConversationLabels: async () => chat.labels,
    setConversationLabels: async (_account, _conversation, labels) => void (chat.labels = labels),
    getContact: async () => chat.contact,
    getCompany: async () => ({ id: 1 }),
    readAttachment: async (_account, id) => chat.files[id] ?? null,
    saveTranscript: async (_account, id, text) => {
      mayFail('saveTranscript');
      const file = chat.messages.flatMap(message => message.attachments ?? []).find(attachment => attachment.id === id);
      if (file) file.transcribed_text = text;
    },
    listPortals: async () => [],
    listPublishedArticles: async () => [],
    listTeams: async () => [],
    assignTeam: async () => undefined,
    setPriority: async () => undefined,
  };
  return Object.assign(chat, { app, appClientFor: () => app });
}

// A brain that answers every turn the same way and keeps what it was asked.
export function answeringBrain(result: Partial<BrainTurnReply> = {}, extra: Partial<BrainClient> = {}) {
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
        reply: 'Yes, we ship to Canada.',
        sources: [{ id: '12', title: 'Shipping', url: null }],
        check: { passed: true, unsupported: [] },
        handoff_note: null,
        guard: { flagged: false },
        tools: [],
        proposals: [],
        handoff: null,
        seconds: 2,
        cost_usd: '0.00400',
        tokens: {},
        ...result,
      };
    },
    grade: async () => ({ verdict: 'same', reason: '', cost_usd: '0' }),
    detect: async () => ({ values: {}, cost_usd: '0' }),
    ...NO_DRAFTING,
    putKnowledge: async () => ({ articles: 0, pieces: 0 }),
    ...extra,
  };
  return { brain, requests };
}

// The parts of the app most tests never call.
export const QUIET_APP = {
  resolveConversation: async () => undefined,
  readAttachment: async () => null,
  saveTranscript: async () => undefined,
};

export const NO_DRAFTING = {
  write: async () => Promise.reject(new Error('not used here')),
  staffStep: async () => Promise.reject(new Error('not used here')),
  memories: async () => Promise.reject(new Error('not used here')),
  sort: async () => Promise.reject(new Error('not used here')),
  translate: async () => Promise.reject(new Error('not used here')),
  quiet: async () => Promise.reject(new Error('not used here')),
  learn: async () => Promise.reject(new Error('not used here')),
  look: async () => Promise.reject(new Error('not used here')),
  ask: async () => Promise.reject(new Error('not used here')),
  draft: async () => Promise.reject(new Error('not used here')),
  build: async () => Promise.reject(new Error('not used here')),
  answers: async () => Promise.reject(new Error('not used here')),
};

// A small HTTP server in the brain's place, so a test runs through the real brain client.
// `answers` maps a path to the JSON it answers with; any other path answers 404.
export async function startStubBrain(answers: Record<string, unknown>) {
  const requests: { method: string; path: string; authorization: string; body: any }[] = [];
  const server = createServer((request, response) => {
    let body = '';
    request.on('data', chunk => (body += chunk));
    request.on('end', () => {
      const path = request.url ?? '';
      requests.push({ method: request.method ?? '', path, authorization: request.headers.authorization ?? '', body: JSON.parse(body) });
      response.statusCode = path in answers ? 200 : 404;
      response.setHeader('content-type', 'application/json');
      response.end(JSON.stringify(answers[path] ?? { detail: 'Not Found' }));
    });
  });
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;
  return {
    url: `http://127.0.0.1:${port}`,
    requests,
    stop: () => new Promise<void>(resolve => server.close(() => resolve())),
  };
}

// A refund that waits for a person, in a conversation.
export async function insertAction(db: Db, teamId: number, conversationId: number): Promise<void> {
  await db.query(
    `insert into agent.actions (team_id, conversation_id, kind, target_id, original_id, amount_minor, currency, fingerprint, status,
       proposed_message_id, customer_message, status_since, created_at)
     values ($1, $2, 'stripe_refund', 'pi_2', 'pi_1', 3400, 'usd', 'f', 'awaiting_approval', 1, 'Done', now(), now())`,
    [teamId, conversationId],
  );
}
