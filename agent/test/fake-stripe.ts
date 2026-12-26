import { encrypt } from '../src/crypto.js';
import type { Db } from '../src/db.js';
import { ENCRYPTION_KEY } from './helpers.js';

// Stripe's MCP server, made up: payments and refunds in memory, read through its generic read tool.

export interface FakePayment {
  id: string;
  amount: number;
  created: number;
  customer?: string;
  currency?: string;
  description?: string;
  disputed?: boolean;
  metadata?: Record<string, string>;
  invoice?: string;
}

export interface FakeRefund {
  id: string;
  payment_intent: string;
  amount: number;
  status: string;
  created: number;
  failure_reason?: string;
}

export function fakeStripe(options: { payments: FakePayment[]; customers?: Record<string, string>; accounts?: Array<{ stripe_context: string; livemode: boolean }> }) {
  const state = {
    payments: options.payments,
    refunds: [] as FakeRefund[],
    customers: options.customers ?? { cus_maya: 'maya@example.com' },
    accounts: options.accounts ?? [{ stripe_context: 'acct_1', livemode: true }],
    // How many of the next requests fail, as if Stripe were down.
    down: 0,
    reads: [] as Array<{ operation: string; parameters: Record<string, any>; stripe_context?: string }>,
  };

  const intentOf = (payment: FakePayment) => {
    const refunded = state.refunds.filter(refund => refund.payment_intent === payment.id && !['failed', 'canceled'].includes(refund.status)).reduce((sum, refund) => sum + refund.amount, 0);
    return {
      id: payment.id,
      status: 'succeeded',
      amount: payment.amount,
      amount_received: payment.amount,
      currency: payment.currency ?? 'usd',
      created: payment.created,
      description: payment.description ?? 'Order 1',
      customer: payment.customer ?? 'cus_maya',
      metadata: payment.metadata ?? {},
      invoice: payment.invoice ?? null,
      livemode: true,
      latest_charge: { amount_refunded: refunded, refunded: refunded === payment.amount, disputed: payment.disputed ?? false },
    };
  };

  const answers: Record<string, (parameters: Record<string, any>) => unknown> = {
    GetCustomers: ({ email }) => ({ data: Object.entries(state.customers).filter(([, known]) => known === email).map(([id]) => ({ id, email: '[REDACTED]' })) }),
    GetPaymentIntents: ({ customer }) => ({ data: state.payments.filter(payment => (payment.customer ?? 'cus_maya') === customer).map(intentOf) }),
    GetPaymentIntentsIntent: ({ id }) => {
      const found = state.payments.find(payment => payment.id === id);
      return found ? intentOf(found) : { isError: true };
    },
    GetRefunds: ({ payment_intent }) => ({ data: state.refunds.filter(refund => refund.payment_intent === payment_intent) }),
  };

  const fetchFn = (async (_url: string, init: RequestInit = {}) => {
    if (state.down > 0) {
      state.down -= 1;
      return new Response('', { status: 503 });
    }
    const { id, method, params } = JSON.parse(String(init.body)) as { id?: number; method: string; params: any };
    const reply = (result: unknown) => new Response(JSON.stringify({ jsonrpc: '2.0', id, result }), { headers: { 'content-type': 'application/json' } });
    if (method === 'tools/list') {
      return reply({ tools: [{ name: 'stripe_api_read', inputSchema: { required: ['stripe_api_operation_id', 'stripe_context', 'livemode'] } }] });
    }
    if (method !== 'tools/call') return reply({});
    if (params.name === 'list_available_accounts_or_orgs') return reply({ structuredContent: { accounts: state.accounts } });
    const { stripe_api_operation_id: operation, parameters, stripe_context } = params.arguments;
    state.reads.push({ operation, parameters, stripe_context });
    const answer = answers[operation]!(parameters) as { isError?: boolean };
    if (answer.isError) return reply({ isError: true, content: [{ type: 'text', text: `No such payment_intent: '${parameters.id}'` }] });
    return reply({ content: [{ type: 'text', text: JSON.stringify(answer) }] });
  }) as typeof fetch;

  return {
    ...state,
    state,
    fetch: fetchFn,
    refund(paymentId: string, change: Partial<FakeRefund> = {}) {
      const payment = state.payments.find(candidate => candidate.id === paymentId)!;
      const refund = { id: `re_${state.refunds.length + 1}`, payment_intent: paymentId, amount: payment.amount, status: 'succeeded', created: payment.created + 3600, ...change };
      state.refunds.push(refund);
      return refund;
    },
  };
}

export async function connectStripe(db: Db, teamId: number): Promise<void> {
  await db.query(
    "insert into agent.connections (team_id, provider, status, access_token_enc, connected_at) values ($1, 'stripe', 'connected', $2, now())",
    [teamId, encrypt('stripe-key', ENCRYPTION_KEY)],
  );
}
