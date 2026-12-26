import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import type { Db } from '../src/db.js';
import { AI_REQUESTS_PER_MONTH, aiUsage, limitMessage, reserveAiRequest } from '../src/drafting/limits.js';
import { createTestTeam, freshDb } from './helpers.js';

let db: Db;
let teamId: number;
const NOW = new Date('2026-12-20T12:00:00Z');

async function fill(kind: string, count: number, at: Date = NOW) {
  await db.query(
    'insert into agent.usage (team_id, kind, created_at) select $1, $2, $3 from generate_series(1, $4)',
    [teamId, kind, at.toISOString(), count],
  );
}

beforeEach(async () => {
  db ??= await freshDb();
  await db.query('truncate agent.teams restart identity cascade');
  teamId = (await createTestTeam(db)).teamId;
});
afterAll(async () => {
  await db?.end();
});

describe('AI drafting limits', () => {
  it('allows 100 requests a month and refuses the 101st', async () => {
    await fill('ask', AI_REQUESTS_PER_MONTH - 1);
    expect(typeof (await reserveAiRequest(db, teamId, 'ask', NOW))).toBe('number');
    expect(await reserveAiRequest(db, teamId, 'ask', NOW)).toBe('limit');
  });

  it('counts ask and draft together and builds apart', async () => {
    await fill('ask', 60);
    await fill('draft', 40);
    expect(await reserveAiRequest(db, teamId, 'draft', NOW)).toBe('limit');
    expect(await reserveAiRequest(db, teamId, 'ask', NOW)).toBe('limit');
    expect(typeof (await reserveAiRequest(db, teamId, 'build', NOW))).toBe('number');
    await fill('build', 2);
    expect(await reserveAiRequest(db, teamId, 'build', NOW)).toBe('limit');
  });

  it('counts parallel requests once', async () => {
    await fill('ask', 95);
    const results = await Promise.all(Array.from({ length: 20 }, () => reserveAiRequest(db, teamId, 'draft', NOW)));
    expect(results.filter(r => typeof r === 'number')).toHaveLength(5);
    expect(results.filter(r => r === 'limit')).toHaveLength(15);
  });

  it('refuses when the monthly cap is reached', async () => {
    await db.query('update agent.teams set monthly_cap_usd = 1 where id = $1', [teamId]);
    await db.query("insert into agent.usage (team_id, kind, cost_usd, created_at) values ($1, 'preview', 1, $2)", [teamId, NOW.toISOString()]);
    expect(await reserveAiRequest(db, teamId, 'ask', NOW)).toBe('cap');
  });

  it('a new month starts again', async () => {
    await fill('ask', AI_REQUESTS_PER_MONTH, new Date('2026-11-30T23:59:59Z'));
    expect(typeof (await reserveAiRequest(db, teamId, 'ask', new Date('2026-12-01T00:00:00Z')))).toBe('number');
  });

  it('usage reports what is left and the reset day', async () => {
    await fill('ask', 3);
    await fill('draft', 4);
    await fill('build', 1);
    expect(await aiUsage(db, teamId, NOW)).toEqual({
      requests_used: 7, requests_limit: 100, builds_used: 1, builds_limit: 3, resets_on: '2027-01-01',
    });
  });

  it('words the refusals', () => {
    expect(limitMessage('limit', 'ask', '2027-01-01')).toBe("You've used this month's 100 AI requests. They come back on 2027-01-01.");
    expect(limitMessage('limit', 'build', '2027-01-01')).toBe("You've used this month's 3 setups. They come back on 2027-01-01.");
    expect(limitMessage('cap', 'draft', '2027-01-01')).toBe("Magpie reached this month's spending limit. Raise it on the Spend page to keep drafting.");
  });
});
