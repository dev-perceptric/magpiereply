import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import type { Db } from '../src/db.js';
import { itemStats, recordUses } from '../src/uses.js';
import { createTestTeam, freshDb, internalApp, internalCall } from './helpers.js';

let db: Db;
let teamId: number;

const OK = 200;
const UNPROCESSABLE = 422;
const WHOLE_THIRD = 33;

beforeEach(async () => {
  db ??= await freshDb();
  await db.query('truncate agent.teams restart identity cascade');
  ({ teamId } = await createTestTeam(db, { accountId: 4 }));
});

afterAll(async () => {
  await db?.end();
});

async function conversation(id: number, state: { resolved?: boolean; autoReplies?: number; person?: boolean; handedOff?: boolean }) {
  await db.query(
    `insert into agent.conversations (team_id, conversation_id, resolved_at, auto_replies, person_replied, handed_off)
     values ($1, $2, $3, $4, $5, $6)`,
    [teamId, id, state.resolved ? new Date() : null, state.autoReplies ?? 0, state.person ?? false, state.handedOff ?? false],
  );
}

describe('recordUses', () => {
  it('records each item once per call', async () => {
    await recordUses(db, teamId, 1, [
      { kind: 'guidance', itemId: 'g1' },
      { kind: 'guidance', itemId: 'g1' },
    ]);
    expect((await db.query('select count(*)::int as n from agent.item_uses')).rows[0].n).toBe(1);
  });
});

describe('itemStats', () => {
  it('counts conversations and their outcomes', async () => {
    await conversation(1, { resolved: true, autoReplies: 1 });
    await conversation(2, { handedOff: true });
    await conversation(3, {});
    for (const id of [1, 2, 3]) await recordUses(db, teamId, id, [{ kind: 'guidance', itemId: 'g1' }]);
    expect(await itemStats(db, teamId, 'guidance')).toEqual({ g1: { used: 3, solved: WHOLE_THIRD, handed_off: WHOLE_THIRD } });
  });

  it('is empty for a kind with no uses', async () => {
    expect(await itemStats(db, teamId, 'rule')).toEqual({});
  });

  it('keeps kinds apart', async () => {
    await conversation(1, {});
    await recordUses(db, teamId, 1, [{ kind: 'rule', itemId: 'r1' }]);
    expect(await itemStats(db, teamId, 'guidance')).toEqual({});
    expect(Object.keys(await itemStats(db, teamId, 'rule'))).toEqual(['r1']);
  });

  it('leaves out uses older than 28 days', async () => {
    await conversation(1, {});
    await recordUses(db, teamId, 1, [{ kind: 'guidance', itemId: 'g1' }]);
    await db.query("update agent.item_uses set used_at = now() - interval '29 days'");
    expect(await itemStats(db, teamId, 'guidance')).toEqual({});
  });
});

describe('GET /internal/accounts/:accountId/stats/:kind', () => {
  it('answers the stats and the window', async () => {
    await conversation(1, { resolved: true, autoReplies: 1 });
    await recordUses(db, teamId, 1, [{ kind: 'procedure', itemId: 'p1' }]);
    const response = await internalApp(db).request('/internal/accounts/4/stats/procedure', internalCall('GET'));
    expect(response.status).toBe(OK);
    expect(await response.json()).toEqual({ items: { p1: { used: 1, solved: 100, handed_off: 0 } }, days: 28 });
  });

  it('answers 422 for an unknown kind', async () => {
    const response = await internalApp(db).request('/internal/accounts/4/stats/banana', internalCall('GET'));
    expect(response.status).toBe(UNPROCESSABLE);
  });

  it('needs the internal key', async () => {
    const response = await internalApp(db).request('/internal/accounts/4/stats/rule', { method: 'GET' });
    expect(response.status).toBe(401);
  });
});
