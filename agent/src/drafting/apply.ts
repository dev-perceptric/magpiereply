import type { PoolClient } from 'pg';
import type { z } from 'zod';
import type { Db } from '../db.js';
import { addQuestion, QUESTIONS_FULL } from '../questions.js';
import { STALE_MESSAGE } from '../train/routes.js';
import { ITEM_SCHEMAS, parseSection, SCHEMAS } from '../train/schemas.js';
import { getSection, saveSection } from '../train/sections.js';
import type { Procedure, SectionName } from '../train/types.js';
import { type LinkedItem, settleItem, settleLinks } from './links.js';
import { hasToolStep, testSchema } from './store.js';
import { AI_AGENT_FIELDS, type AiSection, type ChangeOp, type ItemSection } from './types.js';

// Keep, edit and drop: how a person moves an AI change into the Train draft, or throws it away.
// Keep goes through parseSection and saveSection, the same path as an edit made by hand. Nothing here publishes.

export const CHANGED_SINCE = 'This changed after the draft was made. Drop it, or ask again.';
export const ALREADY_HANDLED = 'This draft was already handled.';
export const EDIT_MISMATCH = "This edit doesn't match the draft.";
export const NOT_FOUND = 'not found';

const NOT_FOUND_STATUS = 404;
const CONFLICT_STATUS = 409;
const INVALID_STATUS = 422;
export type KeepFailure = { status: typeof NOT_FOUND_STATUS | typeof CONFLICT_STATUS | typeof INVALID_STATUS; error: string };

const notFound: KeepFailure = { status: NOT_FOUND_STATUS, error: NOT_FOUND };
const alreadyHandled: KeepFailure = { status: CONFLICT_STATUS, error: ALREADY_HANDLED };
const mismatch: KeepFailure = { status: INVALID_STATUS, error: EDIT_MISMATCH };
const changedSince: KeepFailure = { status: CONFLICT_STATUS, error: CHANGED_SINCE };
const stale: KeepFailure = { status: CONFLICT_STATUS, error: STALE_MESSAGE };
const questionsFull: KeepFailure = { status: CONFLICT_STATUS, error: QUESTIONS_FULL };
const invalid = (issues: { message: string }[]): KeepFailure => ({ status: INVALID_STATUS, error: issues[0]?.message ?? EDIT_MISMATCH });

type Item = LinkedItem;
type SectionValue = Record<string, unknown>;
type DraftSection = Exclude<AiSection, 'tests'>;

// The pending change as Keep reads it, with the value it will apply (the person's edit, when there is one).
type Pending = { id: number; section: AiSection; op: ChangeOp; item_id: string | null; value: unknown; before: unknown };

interface ChangeRow {
  id: string;
  section: AiSection;
  op: ChangeOp;
  item_id: string | null;
  value: unknown;
  before: unknown;
  status: 'pending' | 'kept' | 'dropped';
}

// Where each list section keeps its items. Escalation changes act only on its guidance lines.
const LIST_KEY: Record<ItemSection, string> = {
  guidance: 'items',
  observations: 'items',
  saved_replies: 'items',
  glossary: 'items',
  escalation: 'guidance',
  procedures: 'items',
};

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
const isFailure = (value: unknown): value is KeepFailure => isObject(value) && typeof value.status === 'number' && typeof value.error === 'string';

// Sorts object keys at every depth, so two values that differ only in key order print the same.
function canonical(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonical);
  if (!isObject(value)) return value;
  return Object.fromEntries(
    Object.keys(value)
      .filter(key => value[key] !== undefined)
      .sort()
      .map(key => [key, canonical(value[key])]),
  );
}

// jsonb keeps its own key order and the draft comes back through parseSection in schema order, so compare without it.
export function sameValue(a: unknown, b: unknown): boolean {
  return JSON.stringify(canonical(a)) === JSON.stringify(canonical(b));
}

async function inTransaction<T>(db: Db, work: (client: PoolClient) => Promise<T>): Promise<T> {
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

const CHANGE_COLUMNS = 'id, section, op, item_id, value, before, status';
const toPending = (row: ChangeRow): Pending => ({ ...row, id: Number(row.id) });

// Checks the person's edit the way the store checked the model's value. The id never changes.
function editedValue(change: Pending, edit: unknown): unknown {
  if (change.op === 'remove') return mismatch;
  if (change.section === 'tests') {
    const parsed = testSchema.safeParse(edit);
    return parsed.success ? parsed.data : invalid(parsed.error.issues);
  }
  if (change.section === 'basics' || change.section === 'agent') {
    // An edit may change only the fields the change itself changes, so the before check covers it.
    const fields = Object.keys(isObject(change.before) ? change.before : {});
    if (!isObject(edit) || Object.keys(edit).length === 0 || Object.keys(edit).some(field => !fields.includes(field))) return mismatch;
    if (change.section === 'agent' && Object.keys(edit).some(field => !(AI_AGENT_FIELDS as readonly string[]).includes(field))) return mismatch;
    const shape = SCHEMAS[change.section].shape as Record<string, z.ZodType>;
    const results = Object.entries(edit).map(([field, value]) => [field, shape[field]!.safeParse(value)] as const);
    const broken = results.find(([, result]) => !result.success);
    if (broken) return invalid(broken[1].error!.issues);
    return Object.fromEntries(results.map(([field, result]) => [field, result.data]));
  }
  if (!isObject(edit) || change.item_id === null) return mismatch;
  const parsed = ITEM_SCHEMAS[change.section].safeParse({ ...edit, id: change.item_id });
  if (!parsed.success) return invalid(parsed.error.issues);
  if (change.section === 'procedures' && hasToolStep((parsed.data as Procedure).steps)) return mismatch;
  return parsed.data;
}

// Whether an item is still as the draft found it. Links that went when another policy was removed don't count, and
// neither does being turned off because of that.
function isUnmoved(section: ItemSection, items: Item[], now: Item, before: unknown): boolean {
  if (sameValue(now, before)) return true;
  if (section !== 'guidance' || !isObject(before)) return false;
  const ids = new Set(items.map(item => item.id));
  const settle = (item: Item) => settleItem(item, id => !ids.has(id));
  const expected = settle(before as Item);
  return sameValue(settle(now), expected) || sameValue(settle(now), { ...expected, enabled: before.enabled });
}

// Removing a policy leaves links pointing at nothing, which the section check refuses.
function settled(section: DraftSection, value: SectionValue): SectionValue {
  return section === 'guidance' ? { ...value, items: settleLinks(value.items as Item[]) } : value;
}

// Applies one change to a section's value in memory. Fails with CHANGED_SINCE when its item moved on.
function applyOne(section: DraftSection, current: SectionValue, change: Pending): SectionValue | KeepFailure {
  if (section === 'basics' || section === 'agent') {
    const before = isObject(change.before) ? change.before : {};
    const now = Object.fromEntries(Object.keys(before).map(field => [field, current[field]]));
    if (!sameValue(now, before)) return changedSince;
    return { ...current, ...(change.value as SectionValue) };
  }
  const key = LIST_KEY[section];
  const items = (current[key] ?? []) as Item[];
  if (change.op === 'add') return { ...current, [key]: [...items, change.value] };
  const index = items.findIndex(item => item.id === change.item_id);
  if (index < 0 || !isUnmoved(section, items, items[index]!, change.before)) return changedSince;
  const next = change.op === 'remove' ? items.filter((_, at) => at !== index) : items.map((item, at) => (at === index ? change.value : item));
  return { ...current, [key]: next };
}

type SectionOutcome = { kept: number[]; failed: { id: number; failure: KeepFailure }[] };

// Applies changes to one section one at a time, checking the whole section after each, and saves once.
// A change that fails is skipped and reported; the rest still go in. On 'stale' it reads the draft again, once.
// Removals go first, so they make room for what the set adds. Until the end `current` keeps the links they leave
// behind, so a later change still finds its item as the draft did. `valid` is what gets saved.
async function applyToSection(
  client: PoolClient,
  teamId: number,
  section: DraftSection,
  changes: Pending[],
  retried = false,
): Promise<SectionOutcome> {
  const draft = await getSection(client, teamId, 'draft', section as SectionName);
  const value = draft.value as unknown as SectionValue;
  const start = { current: value, valid: value, kept: [] as number[], failed: [] as SectionOutcome['failed'] };
  const ordered = [...changes.filter(change => change.op === 'remove'), ...changes.filter(change => change.op !== 'remove')];
  const { valid, kept, failed } = ordered.reduce((state, change) => {
    const next = applyOne(section, state.current, change);
    if (isFailure(next)) return { ...state, failed: [...state.failed, { id: change.id, failure: next }] };
    const parsed = parseSection(section, settled(section, next));
    if (!parsed.ok) return { ...state, failed: [...state.failed, { id: change.id, failure: invalid([{ message: parsed.error }]) }] };
    return { ...state, current: next, valid: parsed.value as unknown as SectionValue, kept: [...state.kept, change.id] };
  }, start);
  if (kept.length === 0) return { kept, failed };
  const saved = await saveSection(client, teamId, section, valid as never, draft.updatedAt);
  if (saved !== 'stale') return { kept, failed };
  if (retried) return { kept: [], failed: changes.map(change => ({ id: change.id, failure: stale })) };
  return applyToSection(client, teamId, section, changes, true);
}

async function markKept(client: PoolClient, teamId: number, ids: number[], by: string | null): Promise<void> {
  if (ids.length === 0) return;
  await client.query(
    "update agent.changes set status = 'kept', decided_by = $3, decided_at = now() where team_id = $1 and id = any($2::bigint[])",
    [teamId, ids, by],
  );
}

// Keeps one change. `value` is the person's edit; it replaces the proposed value once it passes the same item check.
export async function keepChange(
  db: Db,
  teamId: number,
  changeId: number,
  opts: { by: string | null; section: AiSection; value?: unknown },
): Promise<'kept' | KeepFailure> {
  return inTransaction(db, async client => {
    // The row lock makes a second Keep or a Drop of the same change wait, then see it handled.
    const found = await client.query<ChangeRow>(
      `select ${CHANGE_COLUMNS} from agent.changes where team_id = $1 and id = $2 for update`,
      [teamId, changeId],
    );
    const row = found.rows[0];
    if (!row) return notFound;
    if (row.status !== 'pending') return alreadyHandled;
    if (row.section !== opts.section) return mismatch;
    const change = toPending(row);
    if (opts.value !== undefined) {
      const edited = editedValue(change, opts.value);
      if (isFailure(edited)) return edited;
      change.value = edited;
    }

    if (change.section === 'tests') {
      // On Keep's own client, so the question and the change's status commit or roll back together.
      const added = await addQuestion(client, teamId, change.value as { question: string; expected: string });
      if (added === 'full') return questionsFull;
    } else {
      const { failed } = await applyToSection(client, teamId, change.section, [change]);
      if (failed[0]) return failed[0].failure;
    }
    // The kept value is what went into the draft, edit included.
    await client.query(
      "update agent.changes set status = 'kept', decided_by = $3, decided_at = now(), value = $4::jsonb where team_id = $1 and id = $2",
      [teamId, changeId, opts.by, JSON.stringify(change.value)],
    );
    return 'kept';
  });
}

// False when the change doesn't exist for this team or was already kept or dropped.
export async function dropChange(db: Db, teamId: number, changeId: number, by: string | null): Promise<boolean> {
  const result = await db.query(
    "update agent.changes set status = 'dropped', decided_by = $3, decided_at = now() where team_id = $1 and id = $2 and status = 'pending'",
    [teamId, changeId, by],
  );
  return (result.rowCount ?? 0) > 0;
}

// Adds Tests questions in order, reporting the ones past the limit.
async function addQuestions(client: PoolClient, teamId: number, changes: Pending[]): Promise<SectionOutcome> {
  return changes.reduce(async (previous, change) => {
    const done = await previous;
    const added = await addQuestion(client, teamId, change.value as { question: string; expected: string });
    if (added === 'full') return { ...done, failed: [...done.failed, { id: change.id, failure: questionsFull }] };
    return { ...done, kept: [...done.kept, change.id] };
  }, Promise.resolve<SectionOutcome>({ kept: [], failed: [] }));
}

// Keeps every pending change in a set. One save per section; a change that fails is reported and the rest still go in.
export async function keepSet(
  db: Db,
  teamId: number,
  setId: number,
  by: string | null,
): Promise<{ kept: number; failed: { id: number; error: string }[] }> {
  return inTransaction(db, async client => {
    const found = await client.query<ChangeRow>(
      `select ${CHANGE_COLUMNS} from agent.changes where team_id = $1 and set_id = $2 and status = 'pending' order by position for update`,
      [teamId, setId],
    );
    const bySection = found.rows.reduce(
      (groups, row) => groups.set(row.section, [...(groups.get(row.section) ?? []), toPending(row)]),
      new Map<AiSection, Pending[]>(),
    );
    // One section after another on the same client, so each reads the draft the last one saved.
    const outcome = await [...bySection].reduce(async (previous, [section, changes]) => {
      const done = await previous;
      const result = section === 'tests' ? await addQuestions(client, teamId, changes) : await applyToSection(client, teamId, section, changes);
      return { kept: [...done.kept, ...result.kept], failed: [...done.failed, ...result.failed] };
    }, Promise.resolve<SectionOutcome>({ kept: [], failed: [] }));
    const { kept } = outcome;
    const failed = outcome.failed.map(({ id, failure }) => ({ id, error: failure.error }));
    await markKept(client, teamId, kept, by);
    return { kept: kept.length, failed };
  });
}

// Drops every pending change in a set. Answers how many it dropped.
export async function dropSet(db: Db, teamId: number, setId: number, by: string | null): Promise<number> {
  const result = await db.query(
    "update agent.changes set status = 'dropped', decided_by = $3, decided_at = now() where team_id = $1 and set_id = $2 and status = 'pending'",
    [teamId, setId, by],
  );
  return result.rowCount ?? 0;
}
