import { randomInt } from 'node:crypto';
import { z } from 'zod';
import { inTransaction, type Db } from '../db.js';
import { listQuestions, MAX_EXPECTED, MAX_QUESTION } from '../questions.js';
import { ITEM_SCHEMAS, SCHEMAS } from '../train/schemas.js';
import { getSection } from '../train/sections.js';
import { DRAFTING_LOCK } from './limits.js';
import { appliesOnlyWith } from './links.js';
import type { Procedure, SectionValues, Step, TrainState } from '../train/types.js';
import {
  AI_AGENT_FIELDS,
  AI_SECTIONS,
  ITEM_SECTIONS,
  MAX_CHANGES_PER_SET,
  MAX_REQUEST,
  ORIGIN_OPS,
  PENDING_LIMIT,
  SOURCE_KINDS,
  type AiSection,
  type AiTrain,
  type Change,
  type ChangeConflict,
  type ChangeSetSummary,
  type ChangeSource,
  type ItemSection,
  type Origin,
  type ProposedChange,
  type SetStage,
} from './types.js';

// Change sets: what AI proposes, stored apart from the Train draft until a person keeps or drops each change.

export const SET_FULL = 'You have too many drafts waiting. Keep or drop some first.';
export const SAME_NAME = 'Same name as one you have.';
export const MODEL_CONFLICT = 'Magpie thinks these two may clash.';
export const STOPS_APPLYING = 'It has no "When" and no other observation that is on, so it stops applying when this one goes.';
export const USES_IT = 'It uses this observation, and keeps working without it.';
export const GOES_OFF = 'It only applies together with this policy, so it turns off when this one goes.';
export const CHANGE_SET_KEEP_DAYS = 90;
const LIST_LIMIT = 20;
const PURGE_BATCH = 1000;
const MAX_REASON = 1000;
const MAX_SOURCES = 20;
const MAX_SOURCE_TITLE = 300;
const MAX_SOURCE_URL = 2000;
const MAX_CONFLICT_TITLE = 80;
const NEW_ID_PREFIX = 'ai';
const NEW_ID_LENGTH = 10;
const NEW_ID_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';

const sourceSchema = z.object({
  kind: z.enum(SOURCE_KINDS),
  title: z.string().max(MAX_SOURCE_TITLE),
  url: z.string().max(MAX_SOURCE_URL).nullable().default(null),
  conversation_id: z.number().int().positive().nullable().default(null),
  turn_id: z.number().int().positive().nullable().default(null),
});

// A Tests question as Keep hands it to addQuestion.
export const testSchema = z.object({
  question: z.string().trim().min(1).max(MAX_QUESTION),
  expected: z.string().trim().min(1).max(MAX_EXPECTED),
});

// Fields an add may leave out; the model often does.
const ADD_DEFAULTS: Record<ItemSection, Record<string, unknown>> = {
  guidance: { enabled: true },
  observations: { enabled: true },
  saved_replies: { enabled: true, observation_ids: [] },
  glossary: { enabled: true, synonyms: [] },
  escalation: { enabled: true },
  procedures: { enabled: true, inbox_ids: 'all' },
};

type Item = { id: string } & Record<string, unknown>;
type Draft = { values: Record<ItemSection, Item[]>; basics: SectionValues['basics']; agent: SectionValues['agent'] };

const isItemSection = (section: AiSection): section is ItemSection => (ITEM_SECTIONS as readonly string[]).includes(section);
const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
// Drops every run of whitespace: "Refund  Policy" and "refundpolicy" become the same name.
const sameName = (text: string) => text.toLowerCase().replace(/\s+/g, '');

export function newItemId(): string {
  const chars = Array.from({ length: NEW_ID_LENGTH }, () => NEW_ID_ALPHABET[randomInt(NEW_ID_ALPHABET.length)]);
  return NEW_ID_PREFIX + chars.join('');
}

// The name a person knows an item by, for conflicts and name matches.
const NAME_FIELD: Record<ItemSection, string> = {
  guidance: 'title',
  observations: 'title',
  saved_replies: 'text',
  glossary: 'term',
  escalation: 'text',
  procedures: 'title',
};
function titleOf(section: ItemSection, item: Record<string, unknown>): string {
  return String(item[NAME_FIELD[section]] ?? '').slice(0, MAX_CONFLICT_TITLE);
}

// Only these sections match adds by name: policies, observations, procedures and glossary terms.
const NAMED_SECTIONS: readonly ItemSection[] = ['guidance', 'observations', 'procedures', 'glossary'];

async function readTrain(db: Db, teamId: number, state: TrainState = 'draft'): Promise<Draft> {
  const [guidance, observations, savedReplies, glossary, escalation, procedures, basics, agent] = await Promise.all([
    getSection(db, teamId, state, 'guidance'),
    getSection(db, teamId, state, 'observations'),
    getSection(db, teamId, state, 'saved_replies'),
    getSection(db, teamId, state, 'glossary'),
    getSection(db, teamId, state, 'escalation'),
    getSection(db, teamId, state, 'procedures'),
    getSection(db, teamId, state, 'basics'),
    getSection(db, teamId, state, 'agent'),
  ]);
  return {
    values: {
      guidance: guidance.value.items as unknown as Item[],
      observations: observations.value.items as unknown as Item[],
      saved_replies: savedReplies.value.items as unknown as Item[],
      glossary: glossary.value.items as unknown as Item[],
      escalation: escalation.value.guidance as unknown as Item[],
      procedures: procedures.value.items as unknown as Item[],
    },
    basics: basics.value,
    agent: agent.value,
  };
}

export function hasToolStep(steps: Step[]): boolean {
  return steps.some(step => step.kind === 'tool' || hasToolStep(step.then ?? []) || hasToolStep(step.otherwise ?? []));
}

// Keeps only pointers to items already in the draft. A policy can't link to itself.
function dropDanglingPointers(section: ItemSection, item: Item, draft: Draft): Item {
  const ids = (from: ItemSection) => new Set(draft.values[from].map(existing => existing.id));
  const keep = (list: unknown, from: ItemSection) => (list as string[]).filter(id => ids(from).has(id));
  if (section === 'guidance') {
    const policies = ids('guidance');
    return {
      ...item,
      links: (item.links as { kind: string; target: string }[]).filter(link => link.target !== item.id && policies.has(link.target)),
      observation_ids: keep(item.observation_ids, 'observations'),
      saved_reply_ids: keep(item.saved_reply_ids, 'saved_replies'),
    };
  }
  if (section === 'saved_replies') return { ...item, observation_ids: keep(item.observation_ids, 'observations') };
  return item;
}

function conflictsFor(section: ItemSection, item: Item, op: 'add' | 'update', named: string[], draft: Draft): ChangeConflict[] {
  // The model's own picks, only for items that exist. The change's own section first, since ids are unique only inside one.
  const order = [section, ...ITEM_SECTIONS.filter(other => other !== section)];
  const fromModel = [...new Set(named)]
    .filter(id => id !== item.id)
    .flatMap(id => {
      const home = order.find(from => draft.values[from].some(existing => existing.id === id));
      const existing = home && draft.values[home].find(candidate => candidate.id === id);
      return home && existing ? [{ item_id: id, title: titleOf(home, existing), reason: MODEL_CONFLICT }] : [];
    });
  const name = sameName(titleOf(section, item));
  const byName =
    op === 'add' && NAMED_SECTIONS.includes(section)
      ? draft.values[section]
          .filter(existing => sameName(titleOf(section, existing)) === name)
          .filter(existing => !fromModel.some(conflict => conflict.item_id === existing.id))
          .map(existing => ({ item_id: existing.id, title: titleOf(section, existing), reason: SAME_NAME }))
      : [];
  return [...fromModel, ...byName];
}

// The ids a set of proposals removes, for the sections policies point at.
type Removed = Record<'guidance' | 'observations', Set<string>>;
function removedBy(proposals: ProposedChange[]): Removed {
  const idsIn = (section: keyof Removed) =>
    new Set(
      proposals.flatMap(proposal =>
        isObject(proposal) && proposal.section === section && proposal.op === 'remove' && typeof proposal.item_id === 'string' ? [proposal.item_id] : [],
      ),
    );
  return { guidance: idsIn('guidance'), observations: idsIn('observations') };
}

// The policies that turn off when this one is removed. Ones the same set removes don't need a mention.
function turnedOffBy(id: string, removed: Removed, draft: Draft): ChangeConflict[] {
  return draft.values.guidance
    .filter(item => !removed.guidance.has(item.id) && appliesOnlyWith(item, target => removed.guidance.has(target)))
    .filter(item => (item.links as { kind: string; target: string }[]).some(link => link.kind === 'needs' && link.target === id))
    .map(item => ({ item_id: item.id, title: titleOf('guidance', item), reason: GOES_OFF }));
}

// The policies that use an observation being removed, as the Observations page names them before a person deletes one.
function usersOf(id: string, removed: Removed, draft: Draft): ChangeConflict[] {
  // A switched-off observation never matches, so it doesn't keep a policy going.
  const staying = new Set(draft.values.observations.filter(item => item.enabled !== false && !removed.observations.has(item.id)).map(item => item.id));
  return draft.values.guidance
    .filter(item => !removed.guidance.has(item.id) && (item.observation_ids as string[]).includes(id))
    .map(item => {
      const stops = !String(item.when ?? '').trim() && !(item.observation_ids as string[]).some(other => staying.has(other));
      return { item_id: item.id, title: titleOf('guidance', item), reason: stops ? STOPS_APPLYING : USES_IT };
    });
}

function conflictsOfRemoving(section: ItemSection, id: string, removed: Removed, draft: Draft): ChangeConflict[] {
  if (section === 'guidance') return turnedOffBy(id, removed, draft);
  return section === 'observations' ? usersOf(id, removed, draft) : [];
}

// The builder and Draft with AI read untrusted text, so they must say where every change came from.
const NEEDS_SOURCE: readonly Origin[] = ['build', 'draft'];

// They also can't set how a policy acts on others or what each reply costs. A person sets those.
const REACH_FIELDS: readonly string[] = ['links', 'priority', 'raise_effort', 'review_tools'];
const withoutReach = (value: Record<string, unknown>) =>
  Object.fromEntries(Object.entries(value).filter(([field]) => !REACH_FIELDS.includes(field)));

type Checked = { item_id: string | null; value: unknown; before: unknown; conflicts: ChangeConflict[] };

// Parses the fields a single-value section may take. Null when none is left or one fails.
function partialValue(section: 'basics' | 'agent', value: unknown): Record<string, unknown> | null {
  if (!isObject(value)) return null;
  const shape = section === 'agent' ? SCHEMAS.agent.shape : SCHEMAS.basics.shape;
  const fields: readonly string[] = section === 'agent' ? AI_AGENT_FIELDS : Object.keys(SCHEMAS.basics.shape);
  const picked = fields.filter(field => value[field] !== undefined);
  if (picked.length === 0) return null;
  const results = picked.map(field => [field, (shape as Record<string, z.ZodType>)[field]!.safeParse(value[field])] as const);
  if (results.some(([, result]) => !result.success)) return null;
  return Object.fromEntries(results.map(([field, result]) => [field, result.data]));
}

// Checks one proposal against the rules for its origin and section. Null means drop it.
function checkProposal(origin: Origin, proposal: ProposedChange, draft: Draft, removed: Removed): Checked | null {
  const { section, op } = proposal;
  if (!(AI_SECTIONS as readonly string[]).includes(section)) return null;
  if (!ORIGIN_OPS[origin][op]?.includes(section)) return null;

  if (section === 'tests') {
    if (op !== 'add') return null;
    const parsed = testSchema.safeParse(proposal.value);
    return parsed.success ? { item_id: null, value: parsed.data, before: null, conflicts: [] } : null;
  }

  if (section === 'basics' || section === 'agent') {
    if (op !== 'update') return null;
    const value = partialValue(section, proposal.value);
    if (!value) return null;
    const current = draft[section] as Record<string, unknown>;
    const before = Object.fromEntries(Object.keys(value).map(field => [field, current[field]]));
    return { item_id: null, value, before, conflicts: [] };
  }

  const items = draft.values[section];
  if (op === 'remove') {
    const existing = items.find(item => item.id === proposal.item_id);
    if (!existing) return null;
    return { item_id: existing.id, value: null, before: existing, conflicts: conflictsOfRemoving(section, existing.id, removed, draft) };
  }

  let candidate: unknown;
  let before: Item | null = null;
  if (op === 'update') {
    before = items.find(item => item.id === proposal.item_id) ?? null;
    if (!before || !isObject(proposal.value)) return null;
    candidate = { ...before, ...proposal.value, id: before.id };
  } else {
    if (!isObject(proposal.value)) return null;
    const value = section === 'guidance' && NEEDS_SOURCE.includes(origin) ? withoutReach(proposal.value) : proposal.value;
    candidate = { ...ADD_DEFAULTS[section], ...value, id: newItemId() };
  }
  const parsed = ITEM_SCHEMAS[section].safeParse(candidate);
  if (!parsed.success) return null;
  if (section === 'procedures' && hasToolStep((parsed.data as Procedure).steps)) return null;
  const item = dropDanglingPointers(section, parsed.data as unknown as Item, draft);
  const named = Array.isArray(proposal.conflicts_with) ? proposal.conflicts_with.filter(id => typeof id === 'string') : [];
  return { item_id: item.id, value: item, before, conflicts: conflictsFor(section, item, op, named, draft) };
}

function cleanSources(sources: unknown): ChangeSource[] {
  if (!Array.isArray(sources)) return [];
  return sources
    .map(source => sourceSchema.safeParse(source))
    .filter(result => result.success)
    .map(result => result.data as ChangeSource)
    .slice(0, MAX_SOURCES);
}

// Answers 'full' when the team already has PENDING_LIMIT changes waiting, and 'running' for a build while another one
// works. The team's lock keeps two tabs from both starting a build. New sets start working.
export async function createSet(
  db: Db,
  teamId: number,
  input: {
    origin: Origin;
    section?: AiSection | null;
    request?: string | null;
    turnId?: number | null;
    usageId?: number | null;
    by: string | null;
    input?: unknown;
  },
): Promise<number | 'full' | 'running'> {
  return inTransaction(db, async client => {
    await client.query('select pg_advisory_xact_lock($1, $2)', [DRAFTING_LOCK, teamId]);
    if (input.origin === 'build' && (await isBuilding(client, teamId))) return 'running';
    const pending = await client.query<{ n: number }>(
      "select count(*)::int as n from agent.changes where team_id = $1 and status = 'pending'",
      [teamId],
    );
    if (pending.rows[0]!.n >= PENDING_LIMIT) return 'full';
    const inserted = await client.query<{ id: string }>(
      `insert into agent.change_sets (team_id, origin, section, request, turn_id, usage_id, created_by, input)
       values ($1, $2, $3, $4, $5, $6, $7, $8::jsonb) returning id`,
      [
        teamId,
        input.origin,
        input.section ?? null,
        input.request?.slice(0, MAX_REQUEST) ?? null,
        input.turnId ?? null,
        input.usageId ?? null,
        input.by,
        input.input === undefined ? null : JSON.stringify(input.input),
      ],
    );
    return Number(inserted.rows[0]!.id);
  });
}

export async function isBuilding(db: Pick<Db, 'query'>, teamId: number): Promise<boolean> {
  const running = await db.query(
    "select 1 from agent.change_sets where team_id = $1 and origin = 'build' and status = 'working' limit 1",
    [teamId],
  );
  return running.rows.length > 0;
}

// Checks every proposal against the draft as it is now, then stores the ones that pass, in order.
export async function saveProposals(
  db: Db,
  teamId: number,
  setId: number,
  origin: Origin,
  proposals: ProposedChange[],
): Promise<{ saved: number; dropped: number }> {
  const owned = await db.query<{ n: number }>(
    'select (select count(*)::int from agent.changes where set_id = $2) as n from agent.change_sets where team_id = $1 and id = $2',
    [teamId, setId],
  );
  if (!owned.rows[0]) throw new Error(`change set ${setId} is not team ${teamId}'s`);
  const already = owned.rows[0].n;
  const draft = await readTrain(db, teamId);
  const removed = removedBy(proposals);

  const rows = proposals
    .flatMap(proposal => {
      if (!isObject(proposal)) return [];
      const sources = cleanSources(proposal.sources);
      if (NEEDS_SOURCE.includes(origin) && sources.length === 0) return [];
      const checked = checkProposal(origin, proposal, draft, removed);
      if (!checked) return [];
      const reason = typeof proposal.reason === 'string' ? proposal.reason.slice(0, MAX_REASON) : '';
      return [{ ...checked, section: proposal.section, op: proposal.op, reason, sources }];
    })
    .slice(0, Math.max(0, MAX_CHANGES_PER_SET - already));

  if (rows.length > 0) {
    await db.query(
      `insert into agent.changes (set_id, team_id, position, section, op, item_id, value, before, reason, sources, conflicts)
       select $1, $2, r.position, r.section, r.op, r.item_id, r.value, r.before, r.reason, r.sources, r.conflicts
       from jsonb_to_recordset($3::jsonb) as r(position integer, section text, op text, item_id text, value jsonb, before jsonb,
         reason text, sources jsonb, conflicts jsonb)`,
      [setId, teamId, JSON.stringify(rows.map((row, index) => ({ ...row, position: already + index })))],
    );
  }
  return { saved: rows.length, dropped: proposals.length - rows.length };
}

// Ends a set. Clears the conversations it read, since they're only kept while its job runs.
export async function finishSet(
  db: Db,
  setId: number,
  outcome: { status: 'ready' | 'failed'; error?: string; dropped?: number; missed?: AiSection[]; stage?: null },
): Promise<void> {
  await db.query(
    `update agent.change_sets set status = $2, error = $3, dropped = coalesce($4, dropped), missed_sections = $5,
       stage = null, input = null, finished_at = now()
     where id = $1`,
    [setId, outcome.status, outcome.error ?? null, outcome.dropped ?? null, outcome.missed ?? []],
  );
}

export async function setStage(db: Db, setId: number, stage: SetStage): Promise<void> {
  await db.query('update agent.change_sets set stage = $2 where id = $1', [setId, stage]);
}

interface SetRow {
  id: string;
  origin: ChangeSetSummary['origin'];
  section: ChangeSetSummary['section'];
  request: string | null;
  turn_id: string | null;
  status: ChangeSetSummary['status'];
  stage: ChangeSetSummary['stage'];
  error: string | null;
  dropped: number;
  missed_sections: AiSection[];
  created_by: string | null;
  created_at: Date;
  finished_at: Date | null;
  cost_usd: string;
  pending: number;
  kept: number;
  dropped_changes: number;
}

const SET_COLUMNS = `s.id, s.origin, s.section, s.request, s.turn_id, s.status, s.stage, s.error, s.dropped, s.missed_sections, s.created_by,
  s.created_at, s.finished_at, coalesce(u.cost_usd, 0::numeric(12, 5))::text as cost_usd,
  (select count(*)::int from agent.changes c where c.set_id = s.id and c.status = 'pending') as pending,
  (select count(*)::int from agent.changes c where c.set_id = s.id and c.status = 'kept') as kept,
  (select count(*)::int from agent.changes c where c.set_id = s.id and c.status = 'dropped') as dropped_changes
  from agent.change_sets s left join agent.usage u on u.id = s.usage_id and u.team_id = s.team_id`;

const toSummary = (row: SetRow): ChangeSetSummary => ({
  id: Number(row.id),
  origin: row.origin,
  section: row.section,
  request: row.request,
  turn_id: row.turn_id === null ? null : Number(row.turn_id),
  status: row.status,
  stage: row.stage,
  error: row.error,
  dropped: row.dropped,
  missed_sections: row.missed_sections,
  created_by: row.created_by,
  created_at: row.created_at.toISOString(),
  finished_at: row.finished_at?.toISOString() ?? null,
  cost_usd: row.cost_usd,
  counts: { pending: row.pending, kept: row.kept, dropped: row.dropped_changes },
});

// The newest sets, plus every older one still working or waiting on a person.
export async function listSets(db: Db, teamId: number): Promise<ChangeSetSummary[]> {
  const result = await db.query<SetRow>(
    `select ${SET_COLUMNS} where s.team_id = $1 and (
       s.id in (select id from agent.change_sets where team_id = $1 order by id desc limit $2)
       or s.status = 'working'
       or s.id in (select set_id from agent.changes where team_id = $1 and status = 'pending')
     ) order by s.id desc`,
    [teamId, LIST_LIMIT],
  );
  return result.rows.map(toSummary);
}

interface ChangeRow extends Omit<Change, 'id' | 'set_id' | 'decided_at'> {
  id: string;
  set_id: string;
  decided_at: Date | null;
}

export async function getSet(db: Db, teamId: number, setId: number): Promise<{ set: ChangeSetSummary; changes: Change[] } | null> {
  const set = await db.query<SetRow>(`select ${SET_COLUMNS} where s.team_id = $1 and s.id = $2`, [teamId, setId]);
  if (!set.rows[0]) return null;
  const changes = await db.query<ChangeRow>(
    `select id, set_id, position, section, op, item_id, value, before, reason, sources, conflicts, status, decided_by, decided_at
     from agent.changes where team_id = $1 and set_id = $2 order by position`,
    [teamId, setId],
  );
  return {
    set: toSummary(set.rows[0]),
    changes: changes.rows.map(row => ({
      ...row,
      id: Number(row.id),
      set_id: Number(row.set_id),
      decided_at: row.decided_at?.toISOString() ?? null,
    })),
  };
}

// Every AI section, as the brain and the MCP server read it: the draft, unless asked for the live version. The agent
// gives only persona and summary. Test questions have no draft, so they're the same either way.
export async function aiTrainFor(db: Db, teamId: number, state: TrainState = 'draft'): Promise<AiTrain> {
  const [draft, questions] = await Promise.all([readTrain(db, teamId, state), listQuestions(db, teamId)]);
  return {
    basics: draft.basics,
    agent: { persona: draft.agent.persona, company_summary: draft.agent.company_summary },
    guidance: draft.values.guidance as unknown as AiTrain['guidance'],
    observations: draft.values.observations as unknown as AiTrain['observations'],
    saved_replies: draft.values.saved_replies as unknown as AiTrain['saved_replies'],
    glossary: draft.values.glossary as unknown as AiTrain['glossary'],
    escalation: draft.values.escalation as unknown as AiTrain['escalation'],
    procedures: draft.values.procedures as unknown as AiTrain['procedures'],
    tests: questions.map(question => ({ question: question.question })),
  };
}

// Deletes sets older than `days`, with their changes, a batch at a time. Cross-team on purpose, like purgeTurns.
// A loop on purpose: each pass deletes one bounded batch until a short batch says nothing old is left.
export async function purgeChangeSets(db: Db, days = CHANGE_SET_KEEP_DAYS): Promise<number> {
  let total = 0;
  for (;;) {
    const result = await db.query(
      `delete from agent.change_sets where id in (
         select id from agent.change_sets where created_at < now() - make_interval(days => $1) order by id limit $2)`,
      [days, PURGE_BATCH],
    );
    total += result.rowCount ?? 0;
    if ((result.rowCount ?? 0) < PURGE_BATCH) return total;
  }
}
