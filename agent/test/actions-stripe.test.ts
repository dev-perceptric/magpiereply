import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { formatAmount, mentionsAmount } from '../src/actions/money.js';
import { readStripe, StripeReadError } from '../src/actions/stripe-read.js';
import type { AppsDeps } from '../src/apps.js';
import type { Db } from '../src/db.js';
import { connectStripe, fakeStripe } from './fake-stripe.js';
import { createTestTeam, ENCRYPTION_KEY, freshDb } from './helpers.js';

describe('money', () => {
  it('writes amounts the way each currency does', () => {
    expect(formatAmount(3400, 'usd')).toBe('$34.00');
    expect(formatAmount(5000, 'jpy')).toBe('¥5,000');
    expect(formatAmount(12345, 'kwd')).toBe('KWD 12.345');
    expect(formatAmount(500, 'isk')).toBe('ISK 5.00');
  });

  it('finds an amount in a message, and no other number', () => {
    for (const text of ['refund the second $34.00?', 'refund $34?', '34,00 € back', 'It was 34.00 USD.']) expect(mentionsAmount(text, 3400, 'usd')).toBe(true);
    for (const text of ['$134.00', '$34.50', 'order 3400', '$34.001', 'refund it?']) expect(mentionsAmount(text, 3400, 'usd')).toBe(false);
    expect(mentionsAmount('$1,234.50 twice', 123450, 'usd')).toBe(true);
    expect(mentionsAmount('5,000 yen', 5000, 'jpy')).toBe(true);
  });
});

describe('reading Stripe', () => {
  let db: Db;
  let teamId: number;
  const stripe = () => fakeStripe({ payments: [{ id: 'pi_1', amount: 3400, created: 1000 }, { id: 'pi_2', amount: 3400, created: 1060, disputed: true }] });
  const deps = (fake: ReturnType<typeof stripe>): AppsDeps => ({ db, encryptionKey: ENCRYPTION_KEY, publicUrl: 'https://agent.example.com', env: {}, fetch: fake.fetch });

  beforeEach(async () => {
    db ??= await freshDb();
    await db.query('truncate agent.teams restart identity cascade');
    ({ teamId } = await createTestTeam(db));
    await connectStripe(db, teamId);
  });
  afterAll(async () => db?.end());

  it('reads refunds and disputes from the latest charge, in the one live account', async () => {
    const fake = stripe();
    fake.refund('pi_1', { amount: 1000 });
    const payments = await readStripe(deps(fake), teamId, async reader => reader.paymentsOf((await reader.customerIdsFor('maya@example.com'))[0]!));
    expect(payments.map(payment => [payment.id, payment.refundedMinor, payment.disputed])).toEqual([['pi_1', 1000, false], ['pi_2', 0, true]]);
    expect(fake.state.reads.map(read => read.stripe_context)).toEqual(['acct_1', 'acct_1']);
  });

  it('answers null for a payment Stripe does not have', async () => {
    expect(await readStripe(deps(stripe()), teamId, reader => reader.payment('pi_missing'))).toBeNull();
  });

  it('tries once more, then says Stripe could not be read', async () => {
    const fake = stripe();
    fake.state.down = 1;
    expect((await readStripe(deps(fake), teamId, reader => reader.payment('pi_1')))?.amountMinor).toBe(3400);
    fake.state.down = 2;
    await expect(readStripe(deps(fake), teamId, reader => reader.payment('pi_1'))).rejects.toThrow(StripeReadError);
  });

  it('refuses a sign-in that opens two live accounts', async () => {
    const fake = stripe();
    fake.state.accounts.push({ stripe_context: 'acct_2', livemode: true });
    await expect(readStripe(deps(fake), teamId, reader => reader.payment('pi_1'))).rejects.toThrow('opens 2 accounts');
  });
});
