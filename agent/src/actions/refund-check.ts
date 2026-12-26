import type { AppsDeps } from '../apps.js';
import { amountOf } from './gate.js';
import { move, type Action, type NewMessage } from './store.js';
import { readStripe, type Refund } from './stripe-read.js';

// Asks Stripe whether a refund happened. Stripe's word is the only thing that ever marks one as done.

export type Found =
  // The full amount went back.
  | { kind: 'refunded'; refundId: string }
  // The full amount is on its way, and the bank hasn't finished.
  | { kind: 'pending'; refundId: string }
  | { kind: 'partial'; refundedMinor: number }
  // Someone refunded the other payment of the pair instead, so the customer has their money.
  | { kind: 'other_refunded' }
  | { kind: 'none' };

const DAY_MS = 24 * 60 * 60_000;
const HOUR_MS = 60 * 60_000;
// Banks sometimes send a refund back weeks later, so a finished one is looked at twice more.
export const RETURN_CHECKS_MS = [7 * DAY_MS, 31 * DAY_MS];
export const SETTLING_CHECKS_MS = [HOUR_MS, ...Array.from({ length: 46 }, (_, index) => (index + 1) * DAY_MS)];

const ON_ITS_WAY = ['pending', 'requires_action'];
const sum = (refunds: Refund[]): number => refunds.reduce((total, refund) => total + refund.amountMinor, 0);

export async function findRefund(deps: AppsDeps, action: Action): Promise<Found> {
  return readStripe(deps, action.teamId, async stripe => {
    const refunds = await stripe.refundsFor(action.targetId);
    const done = refunds.filter(refund => refund.status === 'succeeded');
    if (sum(done) >= action.amountMinor) return { kind: 'refunded', refundId: done[0]!.id };
    const waiting = refunds.filter(refund => ON_ITS_WAY.includes(refund.status));
    if (sum(done) + sum(waiting) >= action.amountMinor) return { kind: 'pending', refundId: waiting[0]!.id };
    if (done.length + waiting.length > 0) return { kind: 'partial', refundedMinor: sum(done) + sum(waiting) };
    const others = (await stripe.refundsFor(action.originalId)).filter(refund => refund.status === 'succeeded' || ON_ITS_WAY.includes(refund.status));
    return sum(others) >= action.amountMinor ? { kind: 'other_refunded' } : { kind: 'none' };
  });
}

// Moves an approved refund on when Stripe shows it. Returns null when there's nothing to move, or someone else did.
export async function settleByHand(deps: AppsDeps, action: Action, found: Found, actor: string, now: Date): Promise<Action | null> {
  // Empty once the customer's details were cleared for a privacy request.
  const customer: NewMessage[] = action.customerMessage ? [{ audience: 'customer', content: action.customerMessage }] : [];
  const name = `Refund #${action.id} (${amountOf(action)})`;
  const after = (ms: number) => new Date(now.getTime() + ms);
  switch (found.kind) {
    case 'refunded':
      return move(deps.db, action.id, {
        from: 'by_hand',
        to: 'succeeded',
        actor,
        now,
        detail: { refund: found.refundId },
        nextCheckAt: after(RETURN_CHECKS_MS[0]!),
        tell: [...customer, { audience: 'team', content: `${name} is done. Stripe shows it as ${found.refundId}.` }],
      });
    case 'pending':
      return move(deps.db, action.id, {
        from: 'by_hand',
        to: 'settling',
        actor,
        now,
        detail: { refund: found.refundId },
        nextCheckAt: after(SETTLING_CHECKS_MS[0]!),
        tell: [...customer, { audience: 'team', content: `${name} is in Stripe as ${found.refundId}, and the bank is still processing it.` }],
      });
    case 'other_refunded':
      return move(deps.db, action.id, {
        from: 'by_hand',
        to: 'already_done',
        actor,
        now,
        reason: 'The other payment of the pair was refunded instead.',
        tell: [...customer, { audience: 'team', content: `${name}: Stripe shows a refund of the other payment of the pair, so the customer has their money back. Don't refund this one too.` }],
      });
    default:
      return null;
  }
}
