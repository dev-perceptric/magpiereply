import { createHash } from 'node:crypto';
import type { AppsDeps } from '../apps.js';
import { actionsPaused } from '../trust.js';
import { decimalsOf, formatAmount } from './money.js';
import { actionHolding, actionsIn, actionsSince, addMessages, createAction, move, refundSettings, WAITING, type Action } from './store.js';
import { readStripe, StripeReadError, type Payment, type Refund, type StripeReader } from './stripe-read.js';

// Decides what happens to a refund Magpie proposes, inside its tool call, so its reply matches the decision. It trusts
// only the payment's id from the model, and reads everything else from Stripe itself.

const DUPLICATE_WINDOW_SECONDS = 24 * 60 * 60;
const DAY_MS = 24 * 60 * 60_000;
export const CUSTOMER_ANSWER_DAYS = 7;
export const FIRST_REMINDER_MS = 4 * 60 * 60_000;
const LOOK_BACK_DAYS = 30;
const MAX_REFUNDS_PER_CUSTOMER = 2;

// What a turn's pass says. The model never sees or fills in any of it.
export interface ActionPass {
  teamId: number;
  conversationId: number;
  runId: number;
  email: string;
  // The customer's newest message in this turn.
  messageId: number;
  // The app team that takes refunds, by name.
  handoffTeam: string | null;
}

export interface ToolAnswer {
  // What Magpie should tell the customer.
  say: string;
  action?: { id: number; status: Action['status']; amount: string };
  handoff?: { team: string | null; reason: string };
  error?: string;
}

export const amountOf = (action: Pick<Action, 'amountMinor' | 'currency'>): string => formatAmount(action.amountMinor, action.currency);

// What people call an action in notes.
export function nameOf(action: Action): string {
  return action.kind === 'stripe_refund' ? `refund #${action.id} (${amountOf(action)})` : `change #${action.id} (${action.details.change?.name ?? 'removed'})`;
}

export const titleOf = (action: Action): string => nameOf(action).replace(/^./, letter => letter.toUpperCase());

export function dayOf(at: Date | number): string {
  const date = typeof at === 'number' ? new Date(at * 1000) : at;
  return date.toLocaleDateString('en-US', { timeZone: 'UTC', year: 'numeric', month: 'short', day: 'numeric' });
}

function minuteOf(seconds: number): string {
  return `${dayOf(seconds)} at ${new Date(seconds * 1000).toISOString().slice(11, 16)} UTC`;
}

// What the approver decides on: change any of it and an earlier card no longer counts.
export function fingerprintOf(target: Payment, original: Payment): string {
  return createHash('sha256').update([target.id, original.id, target.amountMinor, target.currency, target.customerId].join('|')).digest('hex').slice(0, 32);
}

const isUntouched = (payment: Payment): boolean => payment.status === 'succeeded' && payment.refundedMinor === 0 && !payment.disputed;

export function isDuplicateOf(target: Payment, original: Payment): boolean {
  return (
    target.id !== original.id &&
    target.amountMinor === original.amountMinor &&
    target.currency === original.currency &&
    target.description === original.description &&
    target.created >= original.created &&
    target.created - original.created <= DUPLICATE_WINDOW_SECONDS
  );
}

// The earliest matching payment is the real one, so with three alike the second and third are each its duplicate.
function originalOf(target: Payment, payments: Payment[]): Payment | null {
  const earlier = payments.filter(payment => isUntouched(payment) && isDuplicateOf(target, payment)).sort((a, b) => a.created - b.created || a.id.localeCompare(b.id));
  const original = earlier[0];
  // Two in the same second: only the one that sorts later is the duplicate, or each would be the other's.
  if (original && original.created === target.created && original.id.localeCompare(target.id) > 0) return null;
  return original ?? null;
}

function warningsFor(target: Payment, original: Payment, payments: Payment[], recent: Action[]): string[] {
  const warnings: string[] = [];
  if (target.orderId && original.orderId && target.orderId !== original.orderId) {
    warnings.push(`The payments have different order numbers: ${original.orderId} and ${target.orderId}.`);
  }
  if (target.invoiceId && original.invoiceId && target.invoiceId !== original.invoiceId) warnings.push('The payments belong to different invoices.');
  const alike = payments.filter(payment => isUntouched(payment) && (payment.id === original.id || isDuplicateOf(payment, original))).length;
  if (alike > 2) warnings.push(`There are ${alike} matching payments. This refunds one of them.`);
  if (recent.length > 0) warnings.push(`This customer already had a refund in the last ${LOOK_BACK_DAYS} days.`);
  return warnings;
}

const handOff = (pass: ActionPass, reason: string, say: string): ToolAnswer => ({ say, handoff: { team: pass.handoffTeam, reason } });

// Where an action stands, for Magpie to tell the customer.
export function statusLine(action: Action): string {
  const amount = amountOf(action);
  switch (action.status) {
    case 'awaiting_customer':
      return `Ask the customer whether they want the team to refund the second ${amount} charge from ${dayOf(action.details.target?.created ?? action.createdAt)}. Name the exact amount. Nothing is refunded yet.`;
    case 'awaiting_approval':
      return `The customer confirmed the ${amount} refund. A teammate reviews it within one business day. Don't say it's approved.`;
    case 'by_hand':
      return `A teammate is taking care of the ${amount} refund. The customer gets a message here once it's done.`;
    case 'settling':
      return `The ${amount} refund was sent and the bank is still processing it. It takes 5 to 10 business days.`;
    case 'succeeded':
      return `The ${amount} refund was made on ${dayOf(action.statusSince)}. It takes 5 to 10 business days to show up on the customer's statement.`;
    default:
      return `A teammate is looking into the ${amount} charge.`;
  }
}

const answerFor = (action: Action): ToolAnswer => ({ say: statusLine(action), action: { id: action.id, status: action.status, amount: amountOf(action) } });

export async function propose(deps: AppsDeps, pass: ActionPass, paymentId: string, now = new Date()): Promise<ToolAnswer> {
  const { db } = deps;
  const settings = await refundSettings(db, pass.teamId);
  if (!settings.enabled || (await actionsPaused(db))) {
    return handOff(pass, "The customer asks about a duplicate charge, and Magpie isn't handling refunds right now.", 'Say a teammate will look into it.');
  }

  const holding = await actionHolding(db, pass.teamId, paymentId);
  if (holding) {
    // Someone else's payment: say nothing about it.
    if (holding.customerEmail !== pass.email) return { error: 'not_a_duplicate', say: "That charge isn't a duplicate on this account." };
    return answerFor(holding);
  }

  const recent = await actionsSince(db, pass.teamId, pass.email, new Date(now.getTime() - LOOK_BACK_DAYS * DAY_MS));
  const before = recent.find(action => action.targetId === paymentId && ['rejected', 'failed', 'blocked'].includes(action.status));
  if (before) return handOff(pass, `The customer asks again about the ${amountOf(before)} refund that ended as ${before.status}.`, 'Say a teammate will follow up on it.');

  let payments: Payment[];
  let refunds: Refund[] = [];
  try {
    ({ payments, refunds } = await readStripe(deps, pass.teamId, async stripe => {
      const customers = await stripe.customerIdsFor(pass.email);
      const all = (await Promise.all(customers.map(customer => stripe.paymentsOf(customer)))).flat();
      const refunded = all.some(payment => payment.id === paymentId && payment.refundedMinor > 0);
      return { payments: all, refunds: refunded ? await stripe.refundsFor(paymentId) : [] };
    }));
  } catch (error) {
    if (!(error instanceof StripeReadError)) throw error;
    console.error(`[actions] couldn't read Stripe for team ${pass.teamId}:`, error.message);
    return handOff(pass, "The customer asks about a duplicate charge, and Stripe couldn't be read.", "Say you can't see their charges right now, and that a teammate will check.");
  }

  // Only payments of a Stripe customer with the verified email are in the list, so anyone else's isn't found.
  const target = payments.find(payment => payment.id === paymentId);
  if (!target) return { error: 'not_a_duplicate', say: "That charge isn't a duplicate on this account." };
  const amount = formatAmount(target.amountMinor, target.currency);
  if (target.refundedMinor >= target.amountMinor) {
    const last = refunds.reduce((latest, refund) => Math.max(latest, refund.created), 0);
    return { say: `The ${amount} charge was already refunded${last ? ` on ${dayOf(last)}` : ''}. It takes 5 to 10 business days to show up on the customer's statement.` };
  }
  if (target.refundedMinor > 0) return handOff(pass, `The ${amount} charge was already partly refunded.`, 'Say a teammate will take a look at this charge.');
  if (target.disputed) return handOff(pass, `The ${amount} charge is disputed with the customer's bank. A refund on top could pay them twice.`, 'Say a teammate handles this one.');
  const original = originalOf(target, payments);
  if (!original || target.status !== 'succeeded') {
    return { error: 'not_a_duplicate', say: "That charge isn't a duplicate. Explain each charge with its date and amount, and offer a person." };
  }
  if (decimalsOf(target.currency) === 3) return handOff(pass, `The customer was charged ${amount} twice. Refunds in this currency are made by a person.`, 'Say a teammate will take care of it.');

  const refunded = recent.filter(action => ['by_hand', 'settling', 'succeeded', 'already_done'].includes(action.status));
  if (refunded.length >= MAX_REFUNDS_PER_CUSTOMER) {
    return handOff(pass, `The customer was charged ${amount} twice, and had ${refunded.length} refunds in the last ${LOOK_BACK_DAYS} days.`, 'Say a teammate will take a look.');
  }

  const facts = ({ id, created, description }: Payment) => ({ id, created, description });
  const { action } = await createAction(
    db,
    {
      teamId: pass.teamId,
      conversationId: pass.conversationId,
      runId: pass.runId,
      targetId: target.id,
      originalId: original.id,
      amountMinor: target.amountMinor,
      currency: target.currency,
      customerEmail: pass.email,
      details: { target: facts(target), original: facts(original), customerId: target.customerId, livemode: target.livemode, warnings: warningsFor(target, original, payments, refunded) },
      fingerprint: fingerprintOf(target, original),
      proposedMessageId: pass.messageId,
      customerMessage: `Your refund of ${amount} is on its way. It usually takes 5 to 10 business days to show up on your statement.`,
      nextCheckAt: new Date(now.getTime() + CUSTOMER_ANSWER_DAYS * DAY_MS),
    },
    now,
  );
  return answerFor(action);
}

export function approvalNote(action: Action): string {
  const { original, target } = action.details;
  const amount = amountOf(action);
  const lines = [`Refund #${action.id} needs approval: ${amount}`, '', 'The customer says they were charged twice, and confirmed they want the second charge refunded.'];
  if (original && target) lines.push(`Stripe shows two payments of ${amount}: ${minuteOf(original.created)} and ${minuteOf(target.created)}. Neither is refunded.`);
  lines.push('Next: approve or reject it on the card above the reply box.');
  return lines.join('\n');
}

// The customer said yes or no, as Magpie understood it. Whether it counts is decided here.
export async function answer(deps: AppsDeps, pass: ActionPass, said: 'yes' | 'no', now = new Date()): Promise<ToolAnswer> {
  const { db } = deps;
  const settings = await refundSettings(db, pass.teamId);
  if (!settings.enabled || (await actionsPaused(db))) {
    return handOff(pass, `The customer said ${said} to a refund, and Magpie isn't handling refunds right now.`, 'Say a teammate will look into it.');
  }
  const mine = (await actionsIn(db, pass.teamId, pass.conversationId)).filter(action => action.kind === 'stripe_refund' && action.customerEmail === pass.email);
  // The oldest question first, so with two open refunds each answer goes to one.
  const waiting = mine.filter(action => action.status === 'awaiting_customer' && action.askedMessageId !== null && pass.messageId > action.askedMessageId).pop();
  if (waiting) {
    const moved =
      said === 'yes'
        ? await move(db, waiting.id, {
            from: 'awaiting_customer',
            to: 'awaiting_approval',
            actor: 'customer',
            now,
            answeredMessageId: pass.messageId,
            nextCheckAt: new Date(now.getTime() + FIRST_REMINDER_MS),
            tell: [{ audience: 'team', content: approvalNote(waiting), assignTeamId: settings.approverTeamId, needsPerson: true }],
          })
        : await move(db, waiting.id, { from: 'awaiting_customer', to: 'declined', actor: 'customer', now, answeredMessageId: pass.messageId });
    if (moved?.status === 'declined') return { say: `Say you'll leave the ${amountOf(moved)} charge as it is.`, action: answerFor(moved).action };
    if (moved) return answerFor(moved);
  }

  const latest = mine.find(action => ['awaiting_approval', 'by_hand', 'settling', 'succeeded'].includes(action.status));
  if (!latest) return { error: 'nothing_asked', say: 'There is no refund waiting for an answer. Ask what the customer would like.' };
  if (said === 'yes') return answerFor(latest);
  if (latest.status === 'awaiting_approval') {
    const stopped = await move(db, latest.id, {
      from: WAITING,
      to: 'declined',
      actor: 'customer',
      now,
      answeredMessageId: pass.messageId,
      tell: [{ audience: 'team', content: `Refund #${latest.id} (${amountOf(latest)}) is off: the customer changed their mind. Nothing was refunded.` }],
    });
    if (stopped) return { say: `Say the ${amountOf(stopped)} refund is cancelled.`, action: answerFor(stopped).action };
  }
  // Approved already: a person decides whether it can still be stopped.
  await addMessages(db, latest.id, [{ audience: 'team', content: `The customer changed their mind about refund #${latest.id} (${amountOf(latest)}), after it was approved. Check whether it can still be stopped.`, needsPerson: true }], now);
  return { say: `Say the ${amountOf(latest)} refund was already approved, so you've asked a teammate whether it can still be stopped.` };
}

export type Recheck = { kind: 'ok' } | { kind: 'already_done' | 'blocked'; reason: string };

// Reads both payments again when someone approves: a lot can change between the question and the click.
export async function recheck(stripe: StripeReader, action: Action): Promise<Recheck> {
  const [target, original] = await Promise.all([stripe.payment(action.targetId), stripe.payment(action.originalId)]);
  const blocked = (reason: string): Recheck => ({ kind: 'blocked', reason });
  if (!target || !original) return blocked('Stripe no longer has one of the payments.');
  if (target.refundedMinor >= target.amountMinor) return { kind: 'already_done', reason: 'This payment was already refunded in Stripe.' };
  if (original.refundedMinor >= original.amountMinor) return { kind: 'already_done', reason: 'The other payment of the pair was already refunded in Stripe.' };
  if (target.refundedMinor > 0 || original.refundedMinor > 0) return blocked('One of the payments was partly refunded.');
  if (target.disputed || original.disputed) return blocked("One of the payments is disputed with the customer's bank. A refund on top could pay them twice.");
  if (fingerprintOf(target, original) !== action.fingerprint || !isDuplicateOf(target, original)) return blocked('The payments changed in Stripe since Magpie proposed this.');
  return { kind: 'ok' };
}
