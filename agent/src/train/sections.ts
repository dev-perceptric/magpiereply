import type { PoolClient } from 'pg';
import type { Db } from '../db.js';
import {
  DEFAULTS,
  SECTIONS,
  type SectionName,
  type SectionValues,
  type TrainState,
} from './types.js';
import { parseSection } from './schemas.js';

// Admins edit draft rows; publishing copies them to live rows, the only ones customers ever meet.

// updated_at stays Postgres's own text so the microseconds survive the trip to the browser and back.
export type SectionRow<S extends SectionName> = {
  value: SectionValues[S];
  updatedAt: string | null;
};

type Row = { section: SectionName; value: unknown; updated_at: string };

const COLUMNS = "section, value, to_json(updated_at) #>> '{}' as updated_at";

function toRow<S extends SectionName>(
  section: S,
  row: Row | undefined
): SectionRow<S> {
  if (!row)
    return { value: structuredClone(DEFAULTS[section]), updatedAt: null };
  // A policy saved before the new fields existed gets their defaults here. A row that no longer parses is returned as stored.
  if (section === 'guidance') {
    const parsed = parseSection('guidance', row.value);
    if (parsed.ok)
      return { value: parsed.value as SectionValues[S], updatedAt: row.updated_at };
  }
  return { value: row.value as SectionValues[S], updatedAt: row.updated_at };
}

// Both take a pool or a client inside a transaction, so Keep can read and save under a lock on its changes.
export async function getSection<S extends SectionName>(
  db: Db | PoolClient,
  teamId: number,
  state: TrainState,
  section: S
): Promise<SectionRow<S>> {
  const result = await db.query<Row>(
    `select ${COLUMNS} from agent.train_sections where team_id = $1 and state = $2 and section = $3`,
    [teamId, state, section]
  );
  return toRow(section, result.rows[0]);
}

// Saves the draft only if nobody else saved it since this admin loaded it; otherwise answers 'stale'.
export async function saveSection<S extends SectionName>(
  db: Db | PoolClient,
  teamId: number,
  section: S,
  value: SectionValues[S],
  expectedUpdatedAt: string | null
): Promise<SectionRow<S> | 'stale'> {
  const json = JSON.stringify(value);
  const result =
    expectedUpdatedAt === null
      ? await db.query<Row>(
          `insert into agent.train_sections (team_id, state, section, value) values ($1, 'draft', $2, $3::jsonb)
           on conflict (team_id, state, section) do nothing returning ${COLUMNS}`,
          [teamId, section, json]
        )
      : await db.query<Row>(
          `update agent.train_sections set value = $3::jsonb, updated_at = now()
           where team_id = $1 and state = 'draft' and section = $2 and updated_at = $4::timestamptz returning ${COLUMNS}`,
          [teamId, section, json, expectedUpdatedAt]
        );
  return result.rows[0] ? toRow(section, result.rows[0]) : 'stale';
}

export const UNPUBLISHED = `
  select d.section from agent.train_sections d
  left join agent.train_sections l on l.team_id = d.team_id and l.state = 'live' and l.section = d.section
  where d.team_id = $1 and d.state = 'draft' and d.value is distinct from l.value`;

export function inOrder(sections: SectionName[]): SectionName[] {
  return SECTIONS.filter(section => sections.includes(section));
}

export async function unpublishedSections(
  db: Db,
  teamId: number
): Promise<SectionName[]> {
  const result = await db.query<{ section: SectionName }>(UNPUBLISHED, [
    teamId,
  ]);
  return inOrder(result.rows.map(row => row.section));
}

export async function sectionPair<S extends SectionName>(
  db: Db,
  teamId: number,
  section: S
): Promise<{
  draft: SectionRow<S>;
  live: SectionRow<S>;
  unpublished: boolean;
}> {
  const draft = await getSection(db, teamId, 'draft', section);
  const live = await getSection(db, teamId, 'live', section);
  return {
    draft,
    live,
    unpublished: JSON.stringify(draft.value) !== JSON.stringify(live.value),
  };
}
