import { type PoolClient } from 'pg';
import { inTransaction, type Db } from '../db.js';
import type { ChangeRequest } from '../lookups/custom.js';

// The record of every action. The status only ever changes through move(), which writes the history and the messages
// that go with it in the same transaction.

export type ActionStatus =
  | 'awaiting_customer'
  | 'awaiting_approval'
  | 'by_hand'
  | 'settling'
  | 'succeeded'
  | 'already_done'
  | 'declined'
  | 'rejected'
  | 'expired'
  | 'blocked'
  | 'failed';

// Where each status can go. Anything missing here can't happen.
export const MOVES: Record<ActionStatus, ActionStatus[]> = {
  awaiting_customer: ['awaiting_approval', 'by_hand', 'already_done', 'declined', 'rejected', 'expired', 'blocked'],
  // A refund is made by hand. A change in a team's own system is sent by us, so it goes straight to settling.
  awaiting_approval: ['by_hand', 'settling', 'already_done', 'declined', 'rejected', 'expired', 'blocked'],
  by_hand: ['settling', 'succeeded', 'already_done', 'awaiting_approval', 'failed'],
  settling: ['succeeded', 'failed'],
  // The bank can send a refund back weeks later.
  succeeded: ['failed'],
  failed: ['by_hand', 'settling', 'blocked'],
  already_done: [],
  declined: [],
  rejected: [],
  expired: [],
  blocked: [],
};
export const WAITING: ActionStatus[] = ['awaiting_customer', 'awaiting_approval'];
export const UNFINISHED: ActionStatus[] = [...WAITING, 'by_hand', 'settling'];
// These hold the payment: no second action can start for it.
const HOLDS_PAYMENT: ActionStatus[] = [...UNFINISHED, 'succeeded'];

export interface PaymentFacts {
  id: string;
  created: number;
  description: string;
}

export interface ActionDetails {
  target?: PaymentFacts;
  original?: PaymentFacts;
  customerId?: string | null;
  livemode?: boolean;
  warnings?: string[];
  // For a change: the connector's name, what goes into it, and the request as it was when Magpie asked.
  change?: { name: string; values: Array<[name: string, value: string]>; request: ChangeRequest };
}

export type ActionKind = 'stripe_refund' | 'connector_change';

export interface Action {
  id: number;
  kind: ActionKind;
  teamId: number;
  conversationId: number;
  targetId: string;
  // Only a refund has these three.
  originalId: string;
  amountMinor: number;
  currency: string;
  connectorId: number | null;
  customerEmail: string | null;
  details: ActionDetails;
  fingerprint: string;
  status: ActionStatus;
  reason: string | null;
  proposedMessageId: number;
  askedMessageId: number | null;
  timesAsked: number;
  answeredMessageId: number | null;
  decidedById: number | null;
  decidedByName: string | null;
  customerMessage: string;
  statusSince: Date;
  createdAt: Date;
  finishedAt: Date | null;
}

export interface NewMessage {
  audience: 'customer' | 'team';
  content: string;
  assignTeamId?: number | null;
  priority?: 'high' | 'urgent' | null;
  // Someone has to do something, so the conversation is opened.
  needsPerson?: boolean;
}

export interface NewAction {
  kind?: ActionKind;
  status?: 'awaiting_customer' | 'awaiting_approval';
  connectorId?: number;
  teamId: number;
  conversationId: number;
  runId: number | null;
  targetId: string;
  originalId?: string;
  amountMinor?: number;
  currency?: string;
  customerEmail: string;
  details: ActionDetails;
  fingerprint: string;
  proposedMessageId: number;
  customerMessage: string;
  nextCheckAt: Date;
  // Its number is only known once it's saved.
  tell?: (action: Action) => NewMessage[];
}

type Queryable = Pick<PoolClient, 'query'>;
type Row = Record<string, any>;

const num = (value: string | null): number | null => (value === null ? null : Number(value));

function toAction(row: Row): Action {
  return {
    id: Number(row.id),
    kind: row.kind,
    teamId: Number(row.team_id),
    conversationId: Number(row.conversation_id),
    targetId: row.target_id,
    originalId: row.original_id ?? '',
    amountMinor: Number(row.amount_minor ?? 0),
    currency: row.currency ?? '',
    connectorId: num(row.connector_id),
    customerEmail: row.customer_email,
    details: row.details,
    fingerprint: row.fingerprint,
    status: row.status,
    reason: row.reason,
    proposedMessageId: Number(row.proposed_message_id),
    askedMessageId: num(row.asked_message_id),
    timesAsked: row.times_asked,
    answeredMessageId: num(row.answered_message_id),
    decidedById: num(row.decided_by_id),
    decidedByName: row.decided_by_name,
    customerMessage: row.customer_message,
    statusSince: row.status_since,
    createdAt: row.created_at,
    finishedAt: row.finished_at,
  };
}

async function addEvent(client: Queryable, actionId: number, from: ActionStatus | null, to: ActionStatus, actor: string, detail: unknown, now: Date): Promise<void> {
  await client.query('insert into agent.action_events (action_id, from_status, to_status, actor, detail, created_at) values ($1, $2, $3, $4, $5, $6)', [
    actionId,
    from,
    to,
    actor,
    JSON.stringify(detail ?? {}),
    now,
  ]);
}

export async function addMessages(client: Queryable, actionId: number, messages: NewMessage[], now: Date): Promise<void> {
  for (const message of messages) {
    await client.query(
      `insert into agent.action_messages (action_id, audience, content, assign_team_id, priority, needs_person, next_try_at, created_at)
       values ($1, $2, $3, $4, $5, $6, $7, $7)`,
      [actionId, message.audience, message.content, message.assignTeamId ?? null, message.priority ?? null, message.needsPerson ?? false, now],
    );
  }
}

// Saves a new action, or returns the one that already holds this payment or change.
export async function createAction(db: Db, action: NewAction, now: Date): Promise<{ action: Action; created: boolean }> {
  const { kind = 'stripe_refund', status = 'awaiting_customer' } = action;
  const saved = await inTransaction(db, async client => {
    const result = await client.query<Row>(
      `insert into agent.actions (team_id, conversation_id, run_id, kind, target_id, original_id, amount_minor, currency, customer_email,
         details, fingerprint, status, proposed_message_id, customer_message, status_since, next_check_at, created_at, connector_id)
       values ($1, $2, $3, $15, $4, $5, $6, $7, $8, $9, $10, $16, $11, $12, $13, $14, $13, $17)
       on conflict do nothing returning *`,
      [
        action.teamId,
        action.conversationId,
        action.runId,
        action.targetId,
        action.originalId,
        action.amountMinor,
        action.currency,
        action.customerEmail,
        JSON.stringify(action.details),
        action.fingerprint,
        action.proposedMessageId,
        action.customerMessage,
        now,
        action.nextCheckAt,
        kind,
        status,
        action.connectorId ?? null,
      ],
    );
    if (!result.rows[0]) return null;
    const created = toAction(result.rows[0]);
    await addEvent(client, created.id, null, status, 'Magpie', {}, now);
    await addMessages(client, created.id, action.tell?.(created) ?? [], now);
    return created;
  });
  if (saved) return { action: saved, created: true };
  const holding = await actionHolding(db, action.teamId, action.targetId);
  if (!holding) throw new Error(`The action for ${action.targetId} ended while a new one was saved.`);
  return { action: holding, created: false };
}

export interface Move {
  from: ActionStatus | ActionStatus[];
  to: ActionStatus;
  actor: string;
  now: Date;
  detail?: unknown;
  reason?: string | null;
  nextCheckAt?: Date | null;
  answeredMessageId?: number;
  decidedBy?: { id: number; name: string } | null;
  customerMessage?: string;
  tell?: NewMessage[];
}

const PG_UNIQUE_VIOLATION = '23505';

// Moves an action on, only if it's still where the caller thinks it is. Null means someone else got there first.
export async function move(db: Db, actionId: number, change: Move): Promise<Action | null> {
  const from = Array.isArray(change.from) ? change.from : [change.from];
  const wrong = from.find(status => !MOVES[status].includes(change.to));
  if (wrong) throw new Error(`An action can't go from ${wrong} to ${change.to}.`);
  const finished = !UNFINISHED.includes(change.to);
  try {
    return await inTransaction(db, async client => {
      const before = await client.query<{ status: ActionStatus }>('select status from agent.actions where id = $1 for update', [actionId]);
      const status = before.rows[0]?.status;
      if (!status || !from.includes(status)) return null;
      const result = await client.query<Row>(
        `update agent.actions set status = $2, status_since = $3, finished_at = $4, next_check_at = $5, reason = $6,
           answered_message_id = coalesce($7, answered_message_id),
           decided_by_id = case when $8 then $9 else decided_by_id end, decided_by_name = case when $8 then $10 else decided_by_name end,
           customer_message = coalesce($11, customer_message)
         where id = $1 returning *`,
        [
          actionId,
          change.to,
          change.now,
          finished ? change.now : null,
          change.nextCheckAt ?? null,
          change.reason ?? null,
          change.answeredMessageId ?? null,
          change.decidedBy !== undefined,
          change.decidedBy?.id ?? null,
          change.decidedBy?.name ?? null,
          change.customerMessage ?? null,
        ],
      );
      await addEvent(client, actionId, status, change.to, change.actor, change.detail, change.now);
      await addMessages(client, actionId, change.tell ?? [], change.now);
      return toAction(result.rows[0]!);
    });
  } catch (error) {
    // Trying a failed refund again while another action already holds the payment.
    if ((error as { code?: string }).code === PG_UNIQUE_VIOLATION) return null;
    throw error;
  }
}

export async function findAction(db: Db, teamId: number, actionId: number): Promise<Action | null> {
  const result = await db.query<Row>('select * from agent.actions where team_id = $1 and id = $2', [teamId, actionId]);
  return result.rows[0] ? toAction(result.rows[0]) : null;
}

// The action that holds a payment or a change, in any conversation.
export async function actionHolding(db: Db, teamId: number, targetId: string): Promise<Action | null> {
  const result = await db.query<Row>('select * from agent.actions where team_id = $1 and target_id = $2 and status = any($3) order by id desc limit 1', [teamId, targetId, HOLDS_PAYMENT]);
  return result.rows[0] ? toAction(result.rows[0]) : null;
}

const CONVERSATION_LIMIT = 20;

// A conversation's actions, newest first.
export async function actionsIn(db: Db, teamId: number, conversationId: number): Promise<Action[]> {
  const result = await db.query<Row>('select * from agent.actions where team_id = $1 and conversation_id = $2 order by id desc limit $3', [
    teamId,
    conversationId,
    CONVERSATION_LIMIT,
  ]);
  return result.rows.map(toAction);
}

// One customer's refunds since a moment, for the limits that look back.
export async function actionsSince(db: Db, teamId: number, customerEmail: string, since: Date): Promise<Action[]> {
  const result = await db.query<Row>("select * from agent.actions where team_id = $1 and customer_email = $2 and kind = 'stripe_refund' and created_at >= $3 order by id desc", [
    teamId,
    customerEmail,
    since,
  ]);
  return result.rows.map(toAction);
}

// The newest action for one payment or change, whatever came of it.
export async function lastActionOn(db: Db, teamId: number, targetId: string): Promise<Action | null> {
  const result = await db.query<Row>('select * from agent.actions where team_id = $1 and target_id = $2 order by id desc limit 1', [teamId, targetId]);
  return result.rows[0] ? toAction(result.rows[0]) : null;
}

// Notes that the customer was asked, and how often. The first question is the one an answer has to follow.
export async function markAsked(db: Db, actionId: number, firstMessageId: number, times: number): Promise<void> {
  await db.query("update agent.actions set asked_message_id = $2, times_asked = $3 where id = $1 and status = 'awaiting_customer'", [
    actionId,
    firstMessageId,
    times,
  ]);
}

const DUE_LIMIT = 100;
// How long a worker has with a due action or message before another may take it.
const LEASE_MS = 2 * 60_000;

// Takes what's due and holds it, so two workers never handle the same one.
export async function claimDue(db: Db, now: Date): Promise<Action[]> {
  const result = await db.query<Row>(
    `update agent.actions set next_check_at = $2 where id in (
       select id from agent.actions where next_check_at <= $1 order by next_check_at limit $3 for update skip locked
     ) returning *`,
    [now, new Date(now.getTime() + LEASE_MS), DUE_LIMIT],
  );
  return result.rows.map(toAction);
}

// Sets the next check without changing the status, with anything there is to tell.
export async function checkAgain(db: Db, action: Pick<Action, 'id' | 'status'>, nextCheckAt: Date | null, tell: NewMessage[], now: Date): Promise<void> {
  await inTransaction(db, async client => {
    const result = await client.query('update agent.actions set next_check_at = $3 where id = $1 and status = $2', [action.id, action.status, nextCheckAt]);
    if (result.rowCount) await addMessages(client, action.id, tell, now);
  });
}

export interface PendingMessage {
  id: number;
  actionId: number;
  teamId: number;
  conversationId: number;
  audience: 'customer' | 'team';
  content: string;
  assignTeamId: number | null;
  priority: 'high' | 'urgent' | null;
  needsPerson: boolean;
  attempts: number;
  createdAt: Date;
}

// Takes messages that are due, oldest first, and counts the try before it's made.
export async function claimMessages(db: Db, now: Date): Promise<PendingMessage[]> {
  const result = await db.query<Row>(
    `with due as (
       select id from agent.action_messages where next_try_at <= $1 order by id limit $3 for update skip locked
     )
     update agent.action_messages m set next_try_at = $2, attempts = m.attempts + 1
     from due, agent.actions a where m.id = due.id and a.id = m.action_id
     returning m.*, a.team_id, a.conversation_id`,
    [now, new Date(now.getTime() + LEASE_MS), DUE_LIMIT],
  );
  return result.rows
    .map(row => ({
      id: Number(row.id),
      actionId: Number(row.action_id),
      teamId: Number(row.team_id),
      conversationId: Number(row.conversation_id),
      audience: row.audience,
      content: row.content,
      assignTeamId: num(row.assign_team_id),
      priority: row.priority,
      needsPerson: row.needs_person,
      attempts: row.attempts,
      createdAt: row.created_at,
    }))
    .sort((a, b) => a.id - b.id);
}

export async function markSent(db: Db, messageId: number, now: Date): Promise<void> {
  await db.query('update agent.action_messages set sent_at = $2, next_try_at = null where id = $1', [messageId, now]);
}

// Null gives up on it.
export async function tryMessageAt(db: Db, messageId: number, at: Date | null): Promise<void> {
  await db.query('update agent.action_messages set next_try_at = $2 where id = $1', [messageId, at]);
}

export async function eventsOf(db: Db, actionId: number): Promise<Array<{ from: ActionStatus | null; to: ActionStatus; actor: string; detail: any; at: Date }>> {
  const result = await db.query<Row>('select from_status, to_status, actor, detail, created_at from agent.action_events where action_id = $1 order by id', [actionId]);
  return result.rows.map(row => ({ from: row.from_status, to: row.to_status, actor: row.actor, detail: row.detail, at: row.created_at }));
}

// The app team that decides on an action; null leaves it to administrators.
export async function approverTeamOf(db: Db, action: Action): Promise<number | null> {
  if (action.kind === 'stripe_refund') return (await refundSettings(db, action.teamId)).approverTeamId;
  const result = await db.query<{ approver_team_id: string | null }>('select approver_team_id from agent.custom_connectors where id = $1', [action.connectorId]);
  return num(result.rows[0]?.approver_team_id ?? null);
}

export interface RefundSettings {
  enabled: boolean;
  // The app team that approves; null leaves it to administrators.
  approverTeamId: number | null;
}

export async function refundSettings(db: Db, teamId: number): Promise<RefundSettings> {
  const result = await db.query<{ refunds_enabled: boolean; refund_team_id: string | null }>('select refunds_enabled, refund_team_id from agent.teams where id = $1', [teamId]);
  const row = result.rows[0];
  return { enabled: row?.refunds_enabled ?? false, approverTeamId: num(row?.refund_team_id ?? null) };
}
