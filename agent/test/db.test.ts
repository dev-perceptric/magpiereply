import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { createDb, migrate } from '../src/db.js';
import { TEST_DATABASE_URL } from './global-setup.js';

const url = new URL(TEST_DATABASE_URL);
const database = `${url.pathname.slice(1)}_db`;
url.pathname = `/${database}`;
const admin = new pg.Pool({ connectionString: TEST_DATABASE_URL, max: 1 });

beforeAll(async () => {
  await admin.query(`drop database if exists "${database}" with (force)`);
  await admin.query(`create database "${database}"`);
});

afterAll(async () => {
  await admin.query(`drop database if exists "${database}" with (force)`);
  await admin.end();
});

describe('the database', () => {
  it('migrates once when the api and the worker start together', async () => {
    const [api, worker] = [createDb(url.toString()), createDb(url.toString())];

    const applied = await Promise.all([migrate(api), migrate(worker)]);

    expect(applied.map(files => files.length).sort()).toEqual([0, expect.any(Number)]);
    await Promise.all([api.end(), worker.end()]);
  });

  it('keeps working after Postgres closes its connections', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const db = createDb(url.toString());
    await db.query('select 1');

    await admin.query('select pg_terminate_backend(pid) from pg_stat_activity where datname = $1', [database]);
    await vi.waitFor(() => expect(log).toHaveBeenCalled());

    expect((await db.query('select 1 as one')).rows).toEqual([{ one: 1 }]);
    await db.end();
    log.mockRestore();
  });
});
