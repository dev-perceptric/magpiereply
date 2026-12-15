import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import type { Db } from '../src/db.js';
import { createHttpApp } from '../src/http.js';
import { ENCRYPTION_KEY, freshDb } from './helpers.js';

let db: Db;
const KEY = 'internal-key-that-is-at-least-32-chars';
const OK = 200;
const CONFLICT = 409;
const INVALID = 422;
const BOT_ID = 7;
const TOO_LONG = 4001;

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
    },
  });
}

const call = (method: string, body?: unknown) => ({
  method,
  headers: { authorization: `Bearer ${KEY}`, 'content-type': 'application/json' },
  body: body === undefined ? undefined : JSON.stringify(body),
});

type BehaviorJson = { name: string; tone: string; instructions: string; handoff_rules: string[]; updated_at: string | null };
type BehaviorResponse = { draft: BehaviorJson; live: BehaviorJson; unpublished: boolean };

async function getBehavior(): Promise<BehaviorResponse> {
  return (await (await app().request('/internal/accounts/4/behavior', call('GET'))).json()) as BehaviorResponse;
}

function draftBody(overrides: Record<string, unknown> = {}) {
  return { name: 'Magpie', tone: 'neutral', instructions: 'Say we.', handoff_rules: [], updated_at: null, ...overrides };
}

beforeEach(async () => {
  db ??= await freshDb();
  await db.query('truncate agent.teams restart identity cascade');
  await app().request('/internal/accounts/4/connect', call('POST', { name: 'Acme', bot_id: BOT_ID, bot_token: 't', bot_secret: 's' }));
});

afterAll(async () => {
  await db?.end();
});

describe('team behavior', () => {
  it('returns defaults before anything is saved', async () => {
    const body = await getBehavior();
    expect(body.draft.name).toBe('Magpie');
    expect(body.draft.tone).toBe('neutral');
    expect(body.unpublished).toBe(false);
  });

  it('saves a draft without changing live', async () => {
    const response = await app().request('/internal/accounts/4/behavior', call('PUT', draftBody()));
    expect(response.status).toBe(OK);
    const body = await getBehavior();
    expect(body.draft.instructions).toBe('Say we.');
    expect(body.live.instructions).toBe('');
    expect(body.unpublished).toBe(true);
  });

  it('publishes the draft', async () => {
    await app().request('/internal/accounts/4/behavior', call('PUT', draftBody()));
    const response = await app().request('/internal/accounts/4/behavior/publish', call('POST'));
    expect(response.status).toBe(OK);
    const body = await getBehavior();
    expect(body.live.instructions).toBe('Say we.');
    expect(body.unpublished).toBe(false);
  });

  it('rejects instructions over 4000 characters', async () => {
    const response = await app().request('/internal/accounts/4/behavior', call('PUT', draftBody({ instructions: 'a'.repeat(TOO_LONG) })));
    expect(response.status).toBe(INVALID);
    expect(await response.json()).toEqual({ error: 'Instructions can be at most 4,000 characters.' });
  });

  it('rejects a stale draft save', async () => {
    await app().request('/internal/accounts/4/behavior', call('PUT', draftBody()));
    const first = (await getBehavior()).draft.updated_at;
    const saved = await app().request('/internal/accounts/4/behavior', call('PUT', draftBody({ instructions: 'One.', updated_at: first })));
    expect(saved.status).toBe(OK);
    const stale = await app().request('/internal/accounts/4/behavior', call('PUT', draftBody({ instructions: 'Two.', updated_at: first })));
    expect(stale.status).toBe(CONFLICT);
    expect(await stale.json()).toEqual({ error: 'Someone else changed this. Reload to see their changes.' });
    expect((await getBehavior()).draft.instructions).toBe('One.');
  });
});
