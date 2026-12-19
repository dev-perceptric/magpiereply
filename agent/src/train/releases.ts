import type { PoolClient } from 'pg';
import type { Db } from '../db.js';
import { inOrder, UNPUBLISHED } from './sections.js';
import type { SectionName } from './types.js';

// Every publish is a numbered release holding a snapshot of every live section.

const RELEASE_LOCK = 7_002;

export type Release = {
  number: number;
  note: string;
  sections: SectionName[];
  by: string | null;
  rolledBackFrom: number | null;
  createdAt: string;
};

type ReleaseRow = {
  number: number;
  note: string;
  sections: SectionName[];
  published_by: string | null;
  rolled_back_from: number | null;
  created_at: string;
};

const RELEASE_COLUMNS = "number, note, sections, published_by, rolled_back_from, to_json(created_at) #>> '{}' as created_at";

function toRelease(row: ReleaseRow): Release {
  return {
    number: row.number,
    note: row.note,
    sections: inOrder(row.sections),
    by: row.published_by,
    rolledBackFrom: row.rolled_back_from,
    createdAt: row.created_at,
  };
}

async function withTeamLock<T>(db: Db, teamId: number, work: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await db.connect();
  try {
    await client.query('begin');
    await client.query('select pg_advisory_xact_lock($1, $2)', [RELEASE_LOCK, teamId]);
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

async function liveSnapshot(client: PoolClient, teamId: number): Promise<Record<string, unknown>> {
  const rows = await client.query<{ section: string; value: unknown }>(
    "select section, value from agent.train_sections where team_id = $1 and state = 'live'",
    [teamId],
  );
  return Object.fromEntries(rows.rows.map(row => [row.section, row.value]));
}

async function insertRelease(
  client: PoolClient,
  teamId: number,
  fields: { note: string; sections: SectionName[]; snapshot: Record<string, unknown>; by: string | null; rolledBackFrom: number | null },
): Promise<Release> {
  const result = await client.query<ReleaseRow>(
    `insert into agent.releases (team_id, number, note, sections, snapshot, published_by, rolled_back_from)
     select $1, coalesce(max(number), 0) + 1, $2, $3::text[], $4::jsonb, $5, $6 from agent.releases where team_id = $1
     returning ${RELEASE_COLUMNS}`,
    [teamId, fields.note, fields.sections, JSON.stringify(fields.snapshot), fields.by, fields.rolledBackFrom],
  );
  return toRelease(result.rows[0]!);
}

// Copies every changed draft section to live and records a release, in one transaction. No change, no release.
export async function publishTrain(
  db: Db,
  teamId: number,
  options: { note: string; by: string | null },
): Promise<{ sections: SectionName[]; release: Release | null }> {
  return withTeamLock(db, teamId, async client => {
    const changed = await client.query<{ section: SectionName }>(UNPUBLISHED, [teamId]);
    const sections = inOrder(changed.rows.map(row => row.section));
    if (sections.length === 0) return { sections, release: null };
    await client.query(
      `insert into agent.train_sections (team_id, state, section, value)
       select team_id, 'live', section, value from agent.train_sections
       where team_id = $1 and state = 'draft' and section = any($2::text[])
       on conflict (team_id, state, section) do update set value = excluded.value, updated_at = now()`,
      [teamId, sections],
    );
    const snapshot = await liveSnapshot(client, teamId);
    const release = await insertRelease(client, teamId, { note: options.note, sections, snapshot, by: options.by, rolledBackFrom: null });
    return { sections, release };
  });
}

export async function listReleases(db: Db, teamId: number, limit = 50): Promise<Release[]> {
  const result = await db.query<ReleaseRow>(
    `select ${RELEASE_COLUMNS} from agent.releases where team_id = $1 order by number desc limit $2`,
    [teamId, limit],
  );
  return result.rows.map(toRelease);
}

// Puts a release's snapshot back as both live and draft, and records that as a new release.
export async function rollbackTo(db: Db, teamId: number, number: number, by: string | null): Promise<Release | 'missing'> {
  return withTeamLock(db, teamId, async client => {
    const found = await client.query<{ snapshot: Record<string, unknown> }>(
      'select snapshot from agent.releases where team_id = $1 and number = $2',
      [teamId, number],
    );
    if (!found.rows[0]) return 'missing';
    const target = found.rows[0].snapshot;
    const before = await liveSnapshot(client, teamId);
    const names = Object.keys(target);
    for (const state of ['live', 'draft']) {
      await client.query(
        `insert into agent.train_sections (team_id, state, section, value)
         select $1, $2, key, value from jsonb_each($3::jsonb)
         on conflict (team_id, state, section) do update set value = excluded.value, updated_at = now()`,
        [teamId, state, JSON.stringify(target)],
      );
      await client.query(
        'delete from agent.train_sections where team_id = $1 and state = $2 and not (section = any($3::text[]))',
        [teamId, state, names],
      );
    }
    const touched = new Set([...Object.keys(before), ...names]);
    const changed = [...touched].filter(name => JSON.stringify(before[name]) !== JSON.stringify(target[name])) as SectionName[];
    return insertRelease(client, teamId, {
      note: `Rolled back to version ${number}`,
      sections: inOrder(changed),
      snapshot: target,
      by,
      rolledBackFrom: number,
    });
  });
}
