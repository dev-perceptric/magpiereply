import type { AppsDeps } from '../apps.js';
import { actionsPaused } from '../trust.js';
import { failChange } from '../actions/change.js';
import { titleOf } from '../actions/gate.js';
import { formatAmount } from '../actions/money.js';
import { findRefund, RETURN_CHECKS_MS, SETTLING_CHECKS_MS, settleByHand, type Found } from '../actions/refund-check.js';
import { approverTeamOf, checkAgain, claimDue, move, type Action, type NewMessage } from '../actions/store.js';
import { StripeReadError } from '../actions/stripe-read.js';
import { sendMessages, type TellDeps } from '../actions/tell.js';

// Once a minute: reminds people about refunds and changes that wait for them, asks Stripe about the ones that should be there by
// now, and delivers what there is to tell. Everything counts from when an action entered its status, so a late or
// repeated run does the same as one on time.

export interface SweepDeps extends TellDeps {
  apps: Omit<AppsDeps, 'db' | 'encryptionKey'>;
}

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;

const REMIND_AT_MS = 4 * HOUR_MS;
const URGE_AT_MS = 24 * HOUR_MS;
const EXPIRE_AT_MS = 72 * HOUR_MS;
const ESCALATE_BY_HAND_MS = 24 * HOUR_MS;
const GIVE_UP_BY_HAND_MS = 8 * DAY_MS;
const BY_HAND_CHECKS_MS = [2 * MINUTE_MS, 10 * MINUTE_MS, HOUR_MS, 4 * HOUR_MS, ...Array.from({ length: 8 }, (_, index) => (index + 1) * DAY_MS)];

const elapsed = (action: Action, now: Date): number => now.getTime() - action.statusSince.getTime();

function nextOf(action: Action, checks: number[], now: Date): Date | null {
  const next = checks.find(ms => ms > elapsed(action, now));
  return next === undefined ? null : new Date(action.statusSince.getTime() + next);
}

async function remind(deps: AppsDeps, action: Action, now: Date): Promise<void> {
  const age = elapsed(action, now);
  const name = titleOf(action);
  const approverTeamId = await approverTeamOf(deps.db, action);
  const note = (content: string, priority: NewMessage['priority'] = null): NewMessage[] => [{ audience: 'team', content, priority, assignTeamId: approverTeamId, needsPerson: true }];
  if (age >= EXPIRE_AT_MS) {
    await move(deps.db, action.id, {
      from: 'awaiting_approval',
      to: 'expired',
      actor: 'Magpie',
      now,
      tell: note(`${name} expired: nobody decided on it in 3 days. The customer hasn't been told, and expected an answer within one business day. Reply to them now.`, 'urgent'),
    });
    return;
  }
  const next = nextOf(action, [REMIND_AT_MS, URGE_AT_MS, EXPIRE_AT_MS], now);
  const reminder =
    age >= URGE_AT_MS
      ? note(`${name} has waited a day for a decision. It expires in 2 days.`, 'high')
      : age >= REMIND_AT_MS
        ? note(`${name} still needs a decision. Approve or reject it on the card above the reply box.`)
        : [];
  await checkAgain(deps.db, action, next, reminder, now);
}

// Null when Stripe can't be read right now.
async function look(deps: AppsDeps, action: Action): Promise<Found | null> {
  try {
    return await findRefund(deps, action);
  } catch (error) {
    if (!(error instanceof StripeReadError)) throw error;
    console.error(`[actions] couldn't check action ${action.id} in Stripe:`, error.message);
    return null;
  }
}

async function checkByHand(deps: AppsDeps, action: Action, now: Date): Promise<void> {
  const found = await look(deps, action);
  if (found && !['none', 'partial'].includes(found.kind)) {
    await settleByHand(deps, action, found, 'Magpie', now);
    return;
  }
  const age = elapsed(action, now);
  const name = titleOf(action);
  const approverTeamId = await approverTeamOf(deps.db, action);
  const shows =
    found === null
      ? "Magpie can't read Stripe right now, so check there whether it's done."
      : found.kind === 'partial'
        ? `Stripe shows only ${formatAmount(found.refundedMinor, action.currency)} of it refunded.`
        : "Stripe doesn't show a refund.";
  const note = (content: string): NewMessage[] => [{ audience: 'team', content, priority: 'high', assignTeamId: approverTeamId, needsPerson: true }];
  if (age >= GIVE_UP_BY_HAND_MS) {
    await move(deps.db, action.id, {
      from: 'by_hand',
      to: 'failed',
      actor: 'Magpie',
      now,
      reason: `Approved 8 days ago. ${shows}`,
      tell: note(`${name} was approved 8 days ago. ${shows} Magpie stopped checking. If it's still needed, use Try again on the card.`),
    });
    return;
  }
  const next = nextOf(action, BY_HAND_CHECKS_MS, now);
  // Said once, at the check a day after the approval.
  const isDayOld = age >= ESCALATE_BY_HAND_MS && age < 2 * ESCALATE_BY_HAND_MS;
  await checkAgain(deps.db, action, next, isDayOld ? note(`${name} was approved a day ago. ${shows} The customer is still waiting for it.`) : [], now);
}

// A refund Stripe already showed: still with the bank, or done and looked at again in case the bank sent it back.
async function checkSent(deps: AppsDeps, action: Action, now: Date): Promise<void> {
  const found = await look(deps, action);
  const isSettling = action.status === 'settling';
  const checks = isSettling ? SETTLING_CHECKS_MS : RETURN_CHECKS_MS;
  const name = titleOf(action);
  const approverTeamId = await approverTeamOf(deps.db, action);
  const urgent = (content: string): NewMessage[] => [{ audience: 'team', content, priority: 'high', assignTeamId: approverTeamId, needsPerson: true }];

  if (isSettling && found?.kind === 'refunded') {
    await move(deps.db, action.id, {
      from: 'settling',
      to: 'succeeded',
      actor: 'Magpie',
      now,
      nextCheckAt: new Date(now.getTime() + RETURN_CHECKS_MS[0]!),
      tell: [{ audience: 'team', content: `${name} went through.` }],
    });
    return;
  }
  if (found && found.kind !== 'refunded' && found.kind !== 'pending') {
    await move(deps.db, action.id, {
      from: ['settling', 'succeeded'],
      to: 'failed',
      actor: 'Magpie',
      now,
      reason: 'The refund came back: the bank or Stripe cancelled it.',
      tell: urgent(`${name} came back, so the customer doesn't have the money. They were told it's on its way. Agree with them on another way to pay it back.`),
    });
    return;
  }
  const next = nextOf(action, checks, now);
  const isLast = isSettling && next === null;
  await checkAgain(deps.db, action, next, isLast ? urgent(`${name} has been with the bank for 46 days. Magpie stopped checking, so look at it in Stripe.`) : [], now);
}

async function handle(deps: AppsDeps, action: Action, now: Date): Promise<void> {
  switch (action.status) {
    case 'awaiting_customer':
      await move(deps.db, action.id, { from: 'awaiting_customer', to: 'expired', actor: 'Magpie', now, reason: "The customer didn't answer in 7 days." });
      return;
    case 'awaiting_approval':
      return remind(deps, action, now);
    case 'by_hand':
      return checkByHand(deps, action, now);
    case 'settling':
    case 'succeeded':
      if (action.kind === 'connector_change') {
        // Only looked at while it's being sent, and nothing should still be sending by now.
        await failChange(deps.db, action, 'Magpie was cut off while sending it. It may have gone through, so check there before you try again.', now);
        return;
      }
      return checkSent(deps, action, now);
    default:
      return checkAgain(deps.db, action, null, [], now);
  }
}

export async function sweepActions(deps: SweepDeps, now = new Date()): Promise<void> {
  if (await actionsPaused(deps.db)) return;
  const appsDeps: AppsDeps = { db: deps.db, encryptionKey: deps.encryptionKey, ...deps.apps };
  for (const action of await claimDue(deps.db, now)) {
    try {
      await handle(appsDeps, action, now);
    } catch (error) {
      // It's due again once the hold ends.
      console.error(`[actions] couldn't handle action ${action.id}:`, error);
    }
  }
  const sent = await sendMessages(deps, now);
  if (sent > 0) console.log(`[actions] delivered ${sent} messages`);
}
