import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { addMessages, checkAgain, claimDue, claimMessages, createAction, eventsOf, findAction, move, MOVES, type ActionStatus, type NewAction } from '../src/actions/store.js';
import type { Db } from '../src/db.js';
import { createTestTeam, freshDb } from './helpers.js';

const NOW = new Date('2026-12-26T12:00:00Z');
const later = (minutes: number) => new Date(NOW.getTime() + minutes * 60_000);

let db: Db;
let teamId: number;

const refund = (change: Partial<NewAction> = {}): NewAction => ({
  teamId,
  conversationId: 55,
  runId: null,
  targetId: 'pi_2',
  originalId: 'pi_1',
  amountMinor: 3400,
  currency: 'usd',
  customerEmail: 'maya@example.com',
  details: {},
  fingerprint: 'abc',
  proposedMessageId: 10,
  customerMessage: 'Your refund is on its way.',
  nextCheckAt: later(60),
  ...change,
});

beforeEach(async () => {
  db ??= await freshDb();
  await db.query('truncate agent.teams restart identity cascade');
  ({ teamId } = await createTestTeam(db));
});
afterAll(async () => db?.end());

describe('the action record', () => {
  it('keeps one action per payment when 20 are saved at once', async () => {
    const saved = await Promise.all(Array.from({ length: 20 }, (_, index) => createAction(db, refund({ conversationId: index }), NOW)));
    expect(saved.filter(result => result.created)).toHaveLength(1);
    expect(new Set(saved.map(result => result.action.id)).size).toBe(1);
  });

  it('lets one of 20 approvals through, with one history row and one message', async () => {
    const { action } = await createAction(db, refund(), NOW);
    const tell = [{ audience: 'team' as const, content: 'Approved' }];
    const moved = await Promise.all(
      Array.from({ length: 20 }, (_, index) =>
        move(db, action.id, { from: 'awaiting_customer', to: 'by_hand', actor: `Person ${index}`, decidedBy: { id: index, name: `Person ${index}` }, now: NOW, tell }),
      ),
    );
    const winners = moved.filter(result => result !== null);
    expect(winners).toHaveLength(1);
    expect((await eventsOf(db, action.id)).map(event => [event.from, event.to, event.actor])).toEqual([
      [null, 'awaiting_customer', 'Magpie'],
      ['awaiting_customer', 'by_hand', winners[0]!.decidedByName],
    ]);
    expect(await claimMessages(db, NOW)).toHaveLength(1);
  });

  it('makes every listed move and refuses every other one', async () => {
    const statuses = Object.keys(MOVES) as ActionStatus[];
    for (const from of statuses) {
      for (const to of statuses) {
        await db.query('delete from agent.actions');
        const { action } = await createAction(db, refund(), NOW);
        await db.query('update agent.actions set status = $2 where id = $1', [action.id, from]);
        const change = move(db, action.id, { from, to, actor: 'test', now: NOW });
        if (MOVES[from].includes(to)) expect((await change)?.status).toBe(to);
        else await expect(change).rejects.toThrow("can't go from");
      }
    }
  });

  it('changes nothing when the action moved on first', async () => {
    const { action } = await createAction(db, refund(), NOW);
    await move(db, action.id, { from: 'awaiting_customer', to: 'declined', actor: 'customer', now: NOW });
    expect(await move(db, action.id, { from: 'awaiting_customer', to: 'awaiting_approval', actor: 'customer', now: NOW, tell: [{ audience: 'team', content: 'x' }] })).toBeNull();
    expect((await findAction(db, teamId, action.id))?.status).toBe('declined');
    expect(await claimMessages(db, NOW)).toEqual([]);
  });

  it('frees the payment when an action ends, and will not reopen a failed one over a newer one', async () => {
    const { action: first } = await createAction(db, refund(), NOW);
    await db.query("update agent.actions set status = 'failed' where id = $1", [first.id]);
    expect((await createAction(db, refund(), NOW)).created).toBe(true);
    expect(await move(db, first.id, { from: 'failed', to: 'by_hand', actor: 'Dana', now: NOW })).toBeNull();
    expect((await findAction(db, teamId, first.id))?.status).toBe('failed');
  });

  it('gives each due action and message to one worker, and again once its hold ends', async () => {
    const { action } = await createAction(db, refund(), NOW);
    await addMessages(db, action.id, [{ audience: 'team', content: 'one' }], NOW);
    expect(await claimDue(db, later(59))).toEqual([]);
    const claims = await Promise.all([claimDue(db, later(60)), claimDue(db, later(60)), claimDue(db, later(60))]);
    expect(claims.flat()).toHaveLength(1);
    const messages = await Promise.all([claimMessages(db, NOW), claimMessages(db, NOW)]);
    expect(messages.flat().map(message => [message.content, message.attempts, message.conversationId])).toEqual([['one', 1, 55]]);
    expect(await claimDue(db, later(63))).toHaveLength(1);
    expect((await claimMessages(db, later(3)))[0]?.attempts).toBe(2);
  });

  it('says nothing about a check on an action that moved on', async () => {
    const { action } = await createAction(db, refund(), NOW);
    await move(db, action.id, { from: 'awaiting_customer', to: 'declined', actor: 'customer', now: NOW });
    await checkAgain(db, action, later(5), [{ audience: 'team', content: 'reminder' }], NOW);
    expect(await claimMessages(db, NOW)).toEqual([]);
    expect(await claimDue(db, later(10))).toEqual([]);
  });
});
