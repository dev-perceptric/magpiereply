import type { Db } from './db.js';

// How a team wants Magpie to sound and act. Admins edit the draft; publishing copies it to the live copy,
// which is the only one customers ever meet.

export type Tone = 'warm' | 'neutral' | 'formal';
export type BehaviorState = 'draft' | 'live';

export type Behavior = {
  name: string;
  tone: Tone;
  instructions: string;
  handoffRules: string[];
  // Kept as Postgres's own text so the microseconds survive the trip to the browser and back.
  updatedAt: string | null;
};

export type BehaviorInput = Omit<Behavior, 'updatedAt'>;

export const MAX_INSTRUCTIONS = 4000;
export const MAX_NAME = 40;
export const MAX_HANDOFF_RULES = 10;
export const MAX_HANDOFF_RULE = 200;

const DEFAULT_BEHAVIOR: Behavior = { name: 'Magpie', tone: 'neutral', instructions: '', handoffRules: [], updatedAt: null };

type BehaviorRow = { name: string; tone: Tone; instructions: string; handoff_rules: string[]; updated_at: string };

const COLUMNS = "name, tone, instructions, handoff_rules, to_json(updated_at) #>> '{}' as updated_at";

function toBehavior(row: BehaviorRow | undefined): Behavior {
  if (!row) return { ...DEFAULT_BEHAVIOR };
  return { name: row.name, tone: row.tone, instructions: row.instructions, handoffRules: row.handoff_rules, updatedAt: row.updated_at };
}

export async function getBehavior(db: Db, teamId: number, state: BehaviorState): Promise<Behavior> {
  const result = await db.query<BehaviorRow>(`select ${COLUMNS} from agent.behaviors where team_id = $1 and state = $2`, [teamId, state]);
  return toBehavior(result.rows[0]);
}

// Saves the draft only if nobody else saved it since this admin loaded it; otherwise answers 'stale'.
// The behavior as the brain reads it on every turn: a customer's turn, a replay test or a preview.
export async function behaviorForBrain(db: Db, teamId: number, state: BehaviorState) {
  const behavior = await getBehavior(db, teamId, state);
  return { name: behavior.name, tone: behavior.tone, instructions: behavior.instructions, handoff_rules: behavior.handoffRules };
}

export async function saveDraft(
  db: Db,
  teamId: number,
  input: BehaviorInput,
  expectedUpdatedAt: string | null,
): Promise<Behavior | 'stale'> {
  const values = [teamId, input.name, input.tone, input.instructions, JSON.stringify(input.handoffRules)];
  const result =
    expectedUpdatedAt === null
      ? await db.query<BehaviorRow>(
          `insert into agent.behaviors (team_id, state, name, tone, instructions, handoff_rules)
           values ($1, 'draft', $2, $3, $4, $5) on conflict (team_id, state) do nothing returning ${COLUMNS}`,
          values,
        )
      : await db.query<BehaviorRow>(
          `update agent.behaviors set name = $2, tone = $3, instructions = $4, handoff_rules = $5, updated_at = now()
           where team_id = $1 and state = 'draft' and updated_at = $6::timestamptz returning ${COLUMNS}`,
          [...values, expectedUpdatedAt],
        );
  return result.rows[0] ? toBehavior(result.rows[0]) : 'stale';
}

// Copies the draft over the live copy. With no draft yet, the defaults go live.
export async function publishBehavior(db: Db, teamId: number): Promise<Behavior> {
  const draft = await getBehavior(db, teamId, 'draft');
  const result = await db.query<BehaviorRow>(
    `insert into agent.behaviors (team_id, state, name, tone, instructions, handoff_rules)
     values ($1, 'live', $2, $3, $4, $5)
     on conflict (team_id, state) do update set name = excluded.name, tone = excluded.tone,
       instructions = excluded.instructions, handoff_rules = excluded.handoff_rules, updated_at = now()
     returning ${COLUMNS}`,
    [teamId, draft.name, draft.tone, draft.instructions, JSON.stringify(draft.handoffRules)],
  );
  return toBehavior(result.rows[0]);
}

export function sameBehavior(a: Behavior, b: Behavior): boolean {
  return (
    a.name === b.name &&
    a.tone === b.tone &&
    a.instructions === b.instructions &&
    JSON.stringify(a.handoffRules) === JSON.stringify(b.handoffRules)
  );
}
