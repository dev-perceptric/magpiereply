import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import type { Db } from '../src/db.js';
import { recordHandoff } from '../src/handoffs.js';
import { markPersonReplied, markReopened, markResolved } from '../src/trust.js';
import { recordTurn } from '../src/turns.js';
import { createTestTeam, freshDb, internalApp, internalCall } from './helpers.js';

let db: Db;
let teamId: number;
const request = (path: string, method = 'GET', body?: unknown) => internalApp(db).request(`/internal/accounts/1${path}`, internalCall(method, body));
type Report = {
  chats: Record<'current' | 'previous', Record<string, number | null>>;
  reasons: Array<{ reason: string; count: number; previous: number }>;
  ratings: Record<'current' | 'previous', Record<string, { rated: number; good: number }>>;
};
const report = async (ratings: unknown[] = [], days = 30) => (await (await request('/report', 'POST', { days, ratings })).json()) as Report;

interface Chat {
  startedDaysAgo?: number;
  replies?: number;
  handedOff?: boolean;
  personReplied?: boolean;
  resolvedDaysAgo?: number;
  solvedDaysAgo?: number;
  reopenedDaysAgo?: number;
}
const daysAgo = (days?: number) => (days === undefined ? null : new Date(Date.now() - days * 86_400_000).toISOString());
async function chat(id: number, { startedDaysAgo = 1, replies = 1, handedOff = false, personReplied = false, ...at }: Chat = {}) {
  await db.query(
    `insert into agent.conversations (team_id, conversation_id, last_message_id, created_at, auto_replies, handed_off, person_replied, resolved_at, solved_at, reopened_at)
     values ($1, $2, 1, $3, $4, $5, $6, $7, $8, $9)`,
    [teamId, id, daysAgo(startedDaysAgo), replies, handedOff, personReplied, daysAgo(at.resolvedDaysAgo), daysAgo(at.solvedDaysAgo), daysAgo(at.reopenedDaysAgo)],
  );
  const turnId = await recordTurn(db, {
    teamId, runId: null, conversationId: id, inboxId: 3, channel: 'chat', engine: 'magpie', mode: 'auto', outcome: 'replied', handoff: false, labels: [], costUsd: 0,
    tokensIn: 0, tokensOut: 0, seconds: 1, reply: 'Hello', customerMessage: 'Hi', matched: [], tools: [], sources: [], check: null, usage: [],
  });
  await db.query('update agent.turns set created_at = $2 where id = $1', [turnId, daysAgo(startedDaysAgo)]);
}
const idsBehind = async (filter: string, fromDaysAgo = 30) => {
  const range = `from=${encodeURIComponent(daysAgo(fromDaysAgo)!)}&to=${encodeURIComponent(daysAgo(0)!)}`;
  const { sessions } = (await (await request(`/sessions?${filter}&${range}`)).json()) as { sessions: Array<{ conversation_id: number }> };
  return sessions.map(session => session.conversation_id).sort((a, b) => a - b);
};

beforeEach(async () => {
  db = await freshDb();
  ({ teamId } = await createTestTeam(db, { accountId: 1 }));
});
afterAll(async () => db.end());

describe('the report', () => {
  it('counts chats against the period before, and Sessions opens the same ones', async () => {
    await chat(1, { startedDaysAgo: 20, resolvedDaysAgo: 19, solvedDaysAgo: 19 });
    await chat(2, { startedDaysAgo: 20, solvedDaysAgo: 18, reopenedDaysAgo: 17 });
    await chat(3, { startedDaysAgo: 2, resolvedDaysAgo: 1, solvedDaysAgo: 1 });
    await chat(4, { handedOff: true });
    // Magpie only stayed out of this one.
    await chat(5, { replies: 0, handedOff: true });
    // It came back after more than 7 days, which is most likely about something new.
    await chat(6, { startedDaysAgo: 29, resolvedDaysAgo: 2, solvedDaysAgo: 28, reopenedDaysAgo: 10 });
    await chat(7, { startedDaysAgo: 40, resolvedDaysAgo: 39, solvedDaysAgo: 39 });
    const { current, previous } = (await report()).chats;
    expect(current).toEqual({ handled: 5, solved: 3, handed_off: 1, reopened: 1, stayed_solved: 2, settled: 3, seconds_to_solve: 86_400 });
    expect(previous).toMatchObject({ handled: 1, solved: 1, stayed_solved: 1, settled: 1 });
    expect(await idsBehind('group=handled')).toEqual([1, 2, 3, 4, 6]);
    expect(await idsBehind('group=solved')).toEqual([1, 3, 6]);
    expect(await idsBehind('group=handed_off')).toEqual([4]);
    expect(await idsBehind('group=reopened')).toEqual([2]);
    expect(await idsBehind('group=stayed_solved')).toEqual([1, 6]);
  });

  it('says why chats went to people, once per chat and reason', async () => {
    for (const id of [1, 2]) await chat(id, { handedOff: true });
    await chat(3, { handedOff: true, startedDaysAgo: 45 });
    const handoff = (conversationId: number, reason: 'missing_knowledge' | 'tool_failed') => recordHandoff(db, { teamId, conversationId, inboxId: 3, reason });
    for (const id of [1, 1, 2, 3]) await handoff(id, 'missing_knowledge');
    await handoff(2, 'tool_failed');
    expect((await report()).reasons).toEqual([
      { reason: 'missing_knowledge', count: 2, previous: 1 },
      { reason: 'tool_failed', count: 1, previous: 0 },
    ]);
    expect(await idsBehind('reason=tool_failed')).toEqual([2]);
    expect((await request('/sessions?reason=nonsense')).status).toBe(400);
  });

  it('splits ratings by who finished the chat', async () => {
    await chat(1, { resolvedDaysAgo: 0 });
    await chat(2, { personReplied: true, resolvedDaysAgo: 0 });
    const rate = (conversation_id: number, rating: number, current = true) => ({ conversation_id, rating, current });
    const { ratings } = await report([rate(1, 5), rate(1, 2), rate(2, 4), rate(99, 3), rate(1, 4, false)]);
    expect(ratings.current).toEqual({ solved: { rated: 2, good: 1 }, helped: { rated: 1, good: 1 }, people: { rated: 1, good: 0 } });
    expect(ratings.previous.solved).toEqual({ rated: 1, good: 1 });
    expect(await idsBehind('group=helped')).toEqual([2]);
  });

  it('has nothing to divide by for a new team, and refuses a made-up period', async () => {
    expect((await report()).chats.current).toMatchObject({ handled: 0, seconds_to_solve: null });
    expect((await request('/report', 'POST', { days: 12, ratings: [] })).status).toBe(422);
  });
});

describe('when a chat is solved and comes back', () => {
  const times = async (id: number) => (await db.query('select solved_at, reopened_at from agent.conversations where conversation_id = $1', [id])).rows[0];

  it('keeps the first time of each', async () => {
    await chat(1);
    await markResolved(db, teamId, 1);
    const first = await times(1);
    expect(first.solved_at).not.toBeNull();
    await markReopened(db, teamId, 1);
    const { reopened_at: reopenedAt } = await times(1);
    expect(reopenedAt).not.toBeNull();
    await markResolved(db, teamId, 1);
    await markReopened(db, teamId, 1);
    expect(await times(1)).toEqual({ solved_at: first.solved_at, reopened_at: reopenedAt });
  });

  it('leaves out a chat a person answered', async () => {
    await chat(1);
    await markPersonReplied(db, teamId, 1);
    await markResolved(db, teamId, 1);
    await markReopened(db, teamId, 1);
    expect(await times(1)).toEqual({ solved_at: null, reopened_at: null });
  });
});
