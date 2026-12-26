import type { GuidanceItem } from '../src/train/types.js';
import { createHmac, randomBytes } from 'node:crypto';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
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
export const NO_DRAFTING = {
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
