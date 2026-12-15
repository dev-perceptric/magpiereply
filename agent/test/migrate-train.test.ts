import { cp, mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import pg from 'pg';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createDb, migrate, type Db } from '../src/db.js';
import { TEST_DATABASE_URL } from './global-setup.js';

// Migration 008 moves each team's behavior into Train sections and drops the old table.
const MIGRATIONS_DIR = path.resolve(__dirname, '../src/db/migrations');
const TRAIN_MIGRATION = '008_train.sql';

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

describe('migration 008', () => {
  const databaseUrl = separateDatabaseUrl();
  const databaseName = new URL(databaseUrl).pathname.slice(1);
  let db: Db | undefined;
  let oldMigrations: string | undefined;

  const cleanUp = async () => {
    await db?.end();
    db = undefined;
    if (oldMigrations) await rm(oldMigrations, { recursive: true, force: true });
    oldMigrations = undefined;
    await adminQuery(`drop database if exists "${databaseName}" with (force)`);
  };

  const applyMigration = async (file: string) => {
    await db!.query(await readFile(path.join(MIGRATIONS_DIR, file), 'utf8'));
  };

  beforeEach(async () => {
    await cleanUp();
    await adminQuery(`create database "${databaseName}"`);
    db = createDb(databaseUrl);
    oldMigrations = await mkdtemp(path.join(tmpdir(), 'agent-migrations-'));
    for (const file of await readdir(MIGRATIONS_DIR)) {
      if (file < TRAIN_MIGRATION) await cp(path.join(MIGRATIONS_DIR, file), path.join(oldMigrations, file));
    }
    await migrate(db, oldMigrations);
    await db.query(
      `insert into agent.teams (id, account_id, name, hook_id_hash, bot_id, bot_token_enc, bot_secret_enc)
       values (1, 1, 'Team', 'hash-1', 1, 'x', 'y')`,
    );
  });

  afterAll(cleanUp);

  it('copies each behavior into train sections and drops the old table', async () => {
    await db!.query(
      `insert into agent.behaviors (team_id, state, name, tone, instructions, handoff_rules) values
       (1, 'draft', 'Pip', 'warm', 'Say hi', '["Refunds over $100", "Legal"]'),
       (1, 'live', 'Magpie', 'neutral', '', '[]')`,
    );
    await applyMigration(TRAIN_MIGRATION);
    const rows = await db!.query(
      'select state, section, value from agent.train_sections where team_id = 1 order by state, section',
    );
    expect(rows.rows).toEqual([
      { state: 'draft', section: 'basics', value: { name: 'Pip', tone: 'warm', length: 'standard' } },
      {
        state: 'draft',
        section: 'escalation',
        value: {
          rules: [],
          guidance: [
            { id: 'migrated-1', text: 'Refunds over $100', enabled: true },
            { id: 'migrated-2', text: 'Legal', enabled: true },
          ],
        },
      },
      {
        state: 'draft',
        section: 'guidance',
        value: {
          items: [
            { id: 'migrated-instructions-1', category: 'other', title: 'Your instructions', text: 'Say hi', enabled: true },
          ],
        },
      },
      { state: 'live', section: 'basics', value: { name: 'Magpie', tone: 'neutral', length: 'standard' } },
      { state: 'live', section: 'escalation', value: { rules: [], guidance: [] } },
      { state: 'live', section: 'guidance', value: { items: [] } },
    ]);
    const old = await db!.query("select to_regclass('agent.behaviors') as t");
    expect(old.rows[0].t).toBeNull();
  });

  const migrateInstructions = async (instructions: string, handoffRules: string[] = []) => {
    await db!.query(
      "insert into agent.behaviors (team_id, state, name, tone, instructions, handoff_rules) values (1, 'live', 'Pip', 'warm', $1, $2)",
      [instructions, JSON.stringify(handoffRules)],
    );
    await applyMigration(TRAIN_MIGRATION);
    const rows = await db!.query("select section, value from agent.train_sections where team_id = 1 and state = 'live'");
    const value = (section: string) => rows.rows.find(row => row.section === section).value;
    return { guidance: value('guidance').items as { id: string; title: string; text: string; enabled: boolean }[], escalation: value('escalation') };
  };

  it('keeps instructions of exactly 1,000 characters as one guideline', async () => {
    const { guidance } = await migrateInstructions('a'.repeat(1000));
    expect(guidance).toHaveLength(1);
    expect(guidance[0]!.text).toHaveLength(1000);
  });

  it('splits instructions over 1,000 characters at paragraph breaks', async () => {
    const first = `${'First paragraph. '.repeat(40)}`.trim();
    const second = `${'Second paragraph. '.repeat(40)}`.trim();
    const { guidance } = await migrateInstructions(`${first}\n\n${second}`);
    expect(guidance.map(item => item.text)).toEqual([first, second]);
    expect(guidance.map(item => item.id)).toEqual(['migrated-instructions-1', 'migrated-instructions-2']);
    expect(guidance.map(item => item.title)).toEqual(['Your instructions', 'Your instructions (2)']);
  });

  it('splits long instructions without paragraphs at the end of a sentence', async () => {
    const text = 'Be kind to every customer. '.repeat(100).trim();
    const { guidance } = await migrateInstructions(text);
    expect(guidance.length).toBeGreaterThan(1);
    for (const item of guidance) {
      expect(item.text.length).toBeLessThanOrEqual(1000);
      expect(item.text.endsWith('.')).toBe(true);
    }
    expect(guidance.map(item => item.text).join(' ')).toBe(text);
  });

  it('splits 4,000 characters with no break at all into 1,000-character guidelines and loses nothing', async () => {
    const text = 'x'.repeat(4000);
    const { guidance } = await migrateInstructions(text);
    expect(guidance.map(item => item.text.length)).toEqual([1000, 1000, 1000, 1000]);
    expect(guidance.map(item => item.text).join('')).toBe(text);
  });

  it('cuts at a space when a long text has no sentence end', async () => {
    const text = 'word '.repeat(600).trim();
    const { guidance } = await migrateInstructions(text);
    expect(guidance.length).toBeGreaterThan(1);
    expect(guidance.every(item => item.text.length <= 1000 && !item.text.endsWith(' ') && item.text.endsWith('word'))).toBe(true);
    expect(guidance.map(item => item.text).join(' ')).toBe(text);
  });

  it('counts emoji as one character each', async () => {
    const { guidance } = await migrateInstructions('😀'.repeat(2500));
    expect(guidance.map(item => [...item.text].length)).toEqual([1000, 1000, 500]);
  });

  it('migrates whitespace-only instructions as no guidance', async () => {
    const { guidance } = await migrateInstructions('  \n\n \t ');
    expect(guidance).toEqual([]);
  });

  it('stays within the guidance caps for the largest text it can meet', async () => {
    const { guidance } = await migrateInstructions('y'.repeat(30000));
    expect(guidance.length).toBeLessThanOrEqual(40);
    expect(guidance.reduce((sum, item) => sum + item.text.length, 0)).toBeLessThanOrEqual(8000);
  });

  it('skips blank hand-off rules and keeps the numbering of the others', async () => {
    const { escalation } = await migrateInstructions('Hi', ['Legal', '   ', 'Refunds']);
    expect(escalation.guidance).toEqual([
      { id: 'migrated-1', text: 'Legal', enabled: true },
      { id: 'migrated-3', text: 'Refunds', enabled: true },
    ]);
  });

  it('migrates a team with no behavior rows to no sections', async () => {
    await applyMigration(TRAIN_MIGRATION);
    const rows = await db!.query('select 1 from agent.train_sections');
    expect(rows.rows).toEqual([]);
  });

  it('rejects an unknown section name', async () => {
    await applyMigration(TRAIN_MIGRATION);
    await expect(
      db!.query("insert into agent.train_sections (team_id, state, section, value) values (1, 'draft', 'skills', '{}')"),
    ).rejects.toThrow(/check/);
  });
});
