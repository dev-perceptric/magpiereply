import pg from 'pg';
import { PgBoss } from 'pg-boss';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { hasOtherTurn, startQueue, TURN_FAILED_QUEUE, TURN_QUEUE, turnKey } from '../src/queue.js';
import { TEST_DATABASE_URL } from './global-setup.js';

const url = new URL(TEST_DATABASE_URL);
const database = `${url.pathname.slice(1)}_queue`;
url.pathname = `/${database}`;
const admin = new pg.Pool({ connectionString: TEST_DATABASE_URL, max: 1 });
let boss: PgBoss;

beforeAll(async () => {
  await admin.query(`drop database if exists "${database}" with (force)`);
  await admin.query(`create database "${database}"`);
  // The queue as an earlier release made it.
  const older = new PgBoss({ connectionString: url.toString(), schema: 'pgboss' });
  await older.start();
  await older.createQueue(TURN_QUEUE, { policy: 'stately', retryLimit: 3, retryDelay: 5, retryBackoff: true, expireInSeconds: 120 });
  await older.stop({ graceful: false });
  boss = await startQueue(url.toString());
});

afterAll(async () => {
  await boss.stop({ graceful: false });
  await admin.query(`drop database if exists "${database}" with (force)`);
  await admin.end();
});

describe('startQueue', () => {
  it('brings a queue from an earlier release up to date', async () => {
    expect(await boss.getQueue(TURN_QUEUE)).toMatchObject({ policy: 'stately', expireInSeconds: 300, deadLetter: TURN_FAILED_QUEUE });
  });

  it('hands over a turn that failed for good, unless another turn has the chat', async () => {
    const turn = { teamId: 1, conversationId: 55 };
    const id = await boss.send(TURN_QUEUE, turn, { singletonKey: turnKey(turn), retryLimit: 0 });
    await boss.fetch(TURN_QUEUE);
    expect(await hasOtherTurn(boss, turn)).toBe(true);

    await boss.fail(TURN_QUEUE, id!);

    expect(await hasOtherTurn(boss, turn)).toBe(false);
    expect((await boss.fetch(TURN_FAILED_QUEUE)).map(job => job.data)).toEqual([turn]);
  });
});
