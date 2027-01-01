import { readdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import pg, { type PoolClient } from 'pg';

export type Db = pg.Pool;

export function createDb(databaseUrl: string): Db {
  const db = new pg.Pool({ connectionString: databaseUrl, max: 10 });
  // Postgres closes idle connections when it restarts. The pool opens new ones, but an unheard error ends the process.
  db.on('error', error => console.error('[db] lost a connection:', error.message));
  return db;
}

const MIGRATIONS_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), 'db', 'migrations');

// Any fixed number: whoever holds this lock runs the migrations.
const MIGRATION_LOCK = 7_244_001;

// Applies each .sql file in db/migrations once, in name order, each in its own transaction. The api and the worker start
// together, so the second one waits and then finds nothing left to do.
export async function migrate(db: Db, migrationsDir = MIGRATIONS_DIR): Promise<string[]> {
  const client = await db.connect();
  try {
    await client.query('select pg_advisory_lock($1)', [MIGRATION_LOCK]);
    return await applyMigrations(client, migrationsDir);
  } finally {
    // Closing the connection lets go of the lock.
    client.release(true);
  }
}

async function applyMigrations(client: PoolClient, migrationsDir: string): Promise<string[]> {
  await client.query('create schema if not exists agent');
  await client.query(
    'create table if not exists agent.schema_migrations (name text primary key, applied_at timestamptz not null default now())',
  );

  const files = (await readdir(migrationsDir)).filter(name => name.endsWith('.sql')).sort();
  const applied = new Set(
    (await client.query<{ name: string }>('select name from agent.schema_migrations')).rows.map(row => row.name),
  );

  const newlyApplied: string[] = [];
  for (const file of files) {
    if (applied.has(file)) continue;
    const sql = await readFile(path.join(migrationsDir, file), 'utf8');
    try {
      await client.query('begin');
      await client.query(sql);
      await client.query('insert into agent.schema_migrations (name) values ($1)', [file]);
      await client.query('commit');
      newlyApplied.push(file);
    } catch (error) {
      await client.query('rollback');
      throw new Error(`Migration ${file} failed: ${(error as Error).message}`);
    }
  }
  return newlyApplied;
}

// Runs `work` in one transaction: all of it is saved, or none.
export async function inTransaction<T>(db: Db, work: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await db.connect();
  try {
    await client.query('begin');
    const result = await work(client);
    await client.query('commit');
    return result;
  } catch (error) {
    await client.query('rollback');
    throw error;
  } finally {
    client.release();
  }
}
