import type { AppsDeps } from '../apps.js';
import { actionsPaused } from '../trust.js';
import { makeChange, shownValues } from './change.js';
import { amountOf, FIRST_REMINDER_MS, nameOf, recheck, titleOf } from './gate.js';
import { formatAmount } from './money.js';
import { findRefund, settleByHand, type Found } from './refund-check.js';
import { actionsIn, approverTeamOf, findAction, move, refundSettings, UNFINISHED, WAITING, type Action, type ActionStatus, type NewMessage } from './store.js';
import { readStripe, StripeReadError } from './stripe-read.js';

// What a teammate can do with a refund or a change from the card in the inbox. The app says who they are; whether they may is
// decided here.

export const DECISIONS = ['approve', 'reject', 'done', 'cancel', 'try_again'] as const;
export type Decision = (typeof DECISIONS)[number];

export interface Actor {
  id: number;
  name: string;
  admin: boolean;
  // The app teams they're in.
  teamIds: number[];
}

export interface DecisionRequest {
  actionId: number;
  conversationId: number;
  decision: Decision;
  actor: Actor;
  // What the card showed. A decision about something that changed since is refused.
  fingerprint: string;
  customerMessage?: string;
}

// A refusal with a sentence for the person who clicked.
export class DecisionError extends Error {
  constructor(
    message: string,
    readonly status: 403 | 404 | 409 | 422 | 503,
  ) {
    super(message);
  }
}

const FIRST_CHECK_MS = 2 * 60_000;
const DAY_MS = 24 * 60 * 60_000;
// How long a finished card stays above the reply box. A failed one waits for someone to try again.
const FINISHED_SHOWN_MS = DAY_MS;
const FAILED_SHOWN_MS = 30 * DAY_MS;

const canDecide = (actor: Actor, approverTeamId: number | null): boolean => actor.admin || (approverTeamId !== null && actor.teamIds.includes(approverTeamId));

function stripeUrl(action: Action): string {
  return `https://dashboard.stripe.com/${action.details.livemode === false ? 'test/' : ''}payments/${action.targetId}`;
}

function toCard(action: Action, mayDecide: boolean) {
  return {
    id: action.id,
    kind: action.kind,
    status: action.status,
    ...(action.kind === 'stripe_refund' ? { amount: amountOf(action), stripe_url: stripeUrl(action) } : { name: action.details.change?.name ?? null, values: shownValues(action) }),
    original: action.details.original ?? null,
    target: action.details.target ?? null,
    warnings: action.details.warnings ?? [],
    reason: action.reason,
    decided_by: action.decidedByName,
    customer_message: action.customerMessage,
    fingerprint: action.fingerprint,
    can_decide: mayDecide,
  };
}
export type ActionCard = ReturnType<typeof toCard>;

function isShown(action: Action, now: Date): boolean {
  const age = now.getTime() - action.statusSince.getTime();
  return UNFINISHED.includes(action.status) || age < (action.status === 'failed' ? FAILED_SHOWN_MS : FINISHED_SHOWN_MS);
}

export async function cardsFor(deps: AppsDeps, teamId: number, conversationId: number, actor: Actor, now = new Date()): Promise<ActionCard[]> {
  const actions = (await actionsIn(deps.db, teamId, conversationId)).filter(action => isShown(action, now));
  return Promise.all(actions.map(async action => toCard(action, canDecide(actor, await approverTeamOf(deps.db, action)))));
}

const DECIDED: Partial<Record<ActionStatus, string>> = {
  by_hand: 'approved',
  settling: 'approved',
  succeeded: 'approved',
  already_done: 'approved',
  rejected: 'rejected',
};

// Someone else, or the customer, got there first.
function tooLate(action: Action): DecisionError {
  const did = DECIDED[action.status];
  if (did && action.decidedByName) return new DecisionError(`${action.decidedByName} already ${did} this.`, 409);
  if (action.status === 'declined') return new DecisionError('The customer changed their mind, so this refund is off.', 409);
  if (action.status === 'expired') return new DecisionError('This expired. Ask Magpie or the customer to start again.', 409);
  return new DecisionError('This changed. Take another look.', 409);
}

async function readOrRefuse<T>(work: () => Promise<T>): Promise<T> {
  try {
    return await work();
  } catch (error) {
    if (!(error instanceof StripeReadError)) throw error;
    console.error('[actions] could not read Stripe for a decision:', error.message);
    throw new DecisionError("Couldn't read Stripe right now, so nothing changed. Try again in a minute.", 503);
  }
}

// Approving, or trying a failed refund again: both read Stripe fresh, right before the teammate makes the refund.
async function start(deps: AppsDeps, action: Action, request: DecisionRequest, now: Date): Promise<Action | null> {
  const isRetry = action.status === 'failed';
  const from: ActionStatus[] = isRetry ? ['failed'] : WAITING;
  const { actor } = request;
  const result = await readOrRefuse(() => readStripe(deps, action.teamId, stripe => recheck(stripe, action)));
  const decidedBy = { id: actor.id, name: actor.name };
  if (result.kind !== 'ok') {
    if (isRetry) throw new DecisionError(result.reason, 409);
    const next = result.kind === 'already_done' ? 'Let the customer know.' : 'Take over from here: the customer is waiting for an answer.';
    return move(deps.db, action.id, {
      from,
      to: result.kind,
      actor: actor.name,
      now,
      reason: result.reason,
      decidedBy,
      tell: [{ audience: 'team', content: `${titleOf(action)} stopped. ${result.reason} ${next}`, needsPerson: true }],
    });
  }
  return move(deps.db, action.id, {
    from,
    to: 'by_hand',
    actor: actor.name,
    now,
    decidedBy,
    customerMessage: request.customerMessage,
    nextCheckAt: new Date(now.getTime() + FIRST_CHECK_MS),
    tell: [
      {
        audience: 'team',
        content: `${actor.name} approved ${nameOf(action)}.\nNext: make the refund in Stripe: ${stripeUrl(action)}\nMagpie checks Stripe and tells the customer once it's there.`,
      },
    ],
  });
}

function notYet(action: Action, found: Found): DecisionError {
  if (found.kind === 'partial') {
    const refunded = formatAmount(found.refundedMinor, action.currency);
    return new DecisionError(`Stripe shows ${refunded} of ${amountOf(action)} refunded. Refund the rest there, then check again.`, 409);
  }
  return new DecisionError("Stripe doesn't show a refund yet. Magpie keeps checking.", 409);
}

export async function decide(deps: AppsDeps, teamId: number, request: DecisionRequest, now = new Date()): Promise<ActionCard> {
  const { db } = deps;
  const { actor, decision } = request;
  const action = await findAction(db, teamId, request.actionId);
  if (!action || action.conversationId !== request.conversationId) throw new DecisionError("That isn't in this conversation.", 404);
  const isRefund = action.kind === 'stripe_refund';
  if (!canDecide(actor, await approverTeamOf(db, action))) throw new DecisionError('Only administrators and the team that approves this can decide.', 403);

  // Saying no always works. Everything that can lead to money or a message waits while refunds are paused.
  if (decision !== 'reject' && (await actionsPaused(db))) throw new DecisionError(`${isRefund ? 'Refunds' : 'Changes'} are paused right now.`, 409);
  if (isRefund && ['approve', 'try_again'].includes(decision) && !(await refundSettings(db, teamId)).enabled) throw new DecisionError('Refunds are turned off for this account.', 409);
  if (request.fingerprint !== action.fingerprint) throw new DecisionError('This changed. Take another look.', 409);

  const allowed: Record<Decision, ActionStatus[]> = { approve: WAITING, reject: WAITING, done: ['by_hand'], cancel: ['by_hand'], try_again: ['failed'] };
  if (!allowed[decision].includes(action.status)) throw tooLate(action);

  const finish = (moved: Action): ActionCard => toCard(moved, true);
  const moved = await apply(deps, action, request, now);
  if (moved) return finish(moved);
  throw tooLate((await findAction(db, teamId, action.id))!);
}

async function apply(deps: AppsDeps, action: Action, request: DecisionRequest, now: Date): Promise<Action | null> {
  const { actor, decision } = request;
  const name = nameOf(action);
  const note = (content: string): NewMessage[] => [{ audience: 'team', content, needsPerson: true }];
  if (decision === 'approve' || decision === 'try_again') {
    return action.kind === 'stripe_refund' ? start(deps, action, request, now) : makeChange(deps, action, actor, request.customerMessage, now);
  }
  if (decision === 'reject') {
    return move(deps.db, action.id, {
      from: WAITING,
      to: 'rejected',
      actor: actor.name,
      now,
      decidedBy: { id: actor.id, name: actor.name },
      tell: note(`${actor.name} rejected ${name}. The customer hasn't been told, so send them a reply.`),
    });
  }
  // Both need to know what Stripe shows: a refund that's already there can't be cancelled.
  const found = await readOrRefuse(() => findRefund(deps, action));
  if (found.kind !== 'none' && found.kind !== 'partial') return settleByHand(deps, action, found, actor.name, now);
  if (decision === 'done' || found.kind === 'partial') throw notYet(action, found);
  return move(deps.db, action.id, {
    from: 'by_hand',
    to: 'awaiting_approval',
    actor: actor.name,
    now,
    decidedBy: null,
    nextCheckAt: new Date(now.getTime() + FIRST_REMINDER_MS),
    tell: note(`${actor.name} took back the approval of ${name}. Don't refund it in Stripe.`),
  });
}
