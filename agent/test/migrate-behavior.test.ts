import { cp, mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createDb, migrate, type Db } from '../src/db.js';
import { TEST_DATABASE_URL } from './global-setup.js';

// Migration 007 gives every channel its own mode. Channels that were already on must keep the team's mode,
// so a team on Auto doesn't drop to Draft the moment this ships.
const MIGRATIONS_DIR = path.resolve(__dirname, '../src/db/migrations');
const BEFORE_CHANNEL_MODES = '007_behavior.sql';

const separateDatabaseUrl = () => {
  const url = new URL(TEST_DATABASE_URL);
  url.pathname = `${url.pathname}_migration`;
  return url.toString();
};

const adminQuery = async (sql: string) => {
  const url = new URL(TEST_DATABASE_URL);
  url.pathname = '/postgres';
  const admin = new pg.Client({ connectionString: url.toString() });
  await admin.connect();
  await admin.query(sql);
  await admin.end();
};

describe('migration 007', () => {
  const databaseUrl = separateDatabaseUrl();
  const databaseName = new URL(databaseUrl).pathname.slice(1);
  let db: Db;
  let oldMigrations: string;

  beforeAll(async () => {
    await adminQuery(`drop database if exists "${databaseName}" with (force)`);
    await adminQuery(`create database "${databaseName}"`);
    db = createDb(databaseUrl);
    oldMigrations = await mkdtemp(path.join(tmpdir(), 'agent-migrations-'));
    for (const file of await readdir(MIGRATIONS_DIR)) {
      if (file < BEFORE_CHANNEL_MODES) await cp(path.join(MIGRATIONS_DIR, file), path.join(oldMigrations, file));
    }
    await migrate(db, oldMigrations);
  });

  afterAll(async () => {
    await db.end();
    await rm(oldMigrations, { recursive: true, force: true });
    await adminQuery(`drop database if exists "${databaseName}" with (force)`);
  });

  it("copies the team's mode onto channels that were on, and turns the rest off", async () => {
    const team = async (accountId: number, mode: string) => {
      const result = await db.query<{ id: string }>(
        `insert into agent.teams (account_id, name, hook_id_hash, bot_id, bot_token_enc, bot_secret_enc, mode)
         values ($1, 'Team', $2, 1, 'x', 'y', $3) returning id`,
        [accountId, `hash-${accountId}`, mode],
      );
      return Number(result.rows[0]!.id);
    };
    const autoTeam = await team(1, 'auto');
    const draftTeam = await team(2, 'draft');
    await db.query(
      `insert into agent.inbox_settings (team_id, inbox_id, enabled)
       values ($1, 10, true), ($1, 11, false), ($2, 20, true)`,
      [autoTeam, draftTeam],
    );

    await migrate(db);

    const modes = await db.query<{ inbox_id: string; mode: string }>(
      'select inbox_id, mode from agent.inbox_settings order by inbox_id',
    );
    expect(modes.rows.map(row => [Number(row.inbox_id), row.mode])).toEqual([
      [10, 'auto'],
      [11, 'off'],
      [20, 'draft'],
    ]);
  });
});
