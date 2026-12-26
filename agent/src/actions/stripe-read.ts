import { accessFor, mcpUrlFor, type AppsDeps } from '../apps.js';
import { openSession, type McpSession, McpError } from '../mcp.js';

// Reads a team's payments and refunds through its own Stripe sign-in. Nothing here changes anything in Stripe.

export interface Payment {
  id: string;
  status: string;
  amountMinor: number;
  currency: string;
  // Unix seconds.
  created: number;
  description: string;
  customerId: string | null;
  // Both live on the payment's latest charge, never on the PaymentIntent itself.
  refundedMinor: number;
  disputed: boolean;
  invoiceId: string | null;
  // The shop's own order number, when it put one in the payment's metadata.
  orderId: string | null;
  livemode: boolean;
}

export interface Refund {
  id: string;
  amountMinor: number;
  status: string;
  created: number;
  failureReason: string | null;
}

export interface StripeReader {
  customerIdsFor(email: string): Promise<string[]>;
  paymentsOf(customerId: string): Promise<Payment[]>;
  // Null when Stripe has no such payment.
  payment(id: string): Promise<Payment | null>;
  refundsFor(paymentId: string): Promise<Refund[]>;
}

// Stripe couldn't be read: it was down, slow, or refused the sign-in.
export class StripeReadError extends Error {}

const READ_TIMEOUT_MS = 8_000;
const RETRY_AFTER_MS = 500;
const PAYMENTS_LIMIT = 20;
const REFUNDS_LIMIT = 100;
const READ_TOOL = 'stripe_api_read';
const REDACTED = '[REDACTED]';

type Row = Record<string, any>;

// The server answers with structured content, or with the same JSON as text.
function jsonOf(answer: unknown): any {
  if (!Array.isArray(answer)) return answer;
  const block = answer.find(item => typeof item?.text === 'string');
  return block ? JSON.parse(block.text) : null;
}

function rowsOf(answer: unknown): Row[] {
  const body = jsonOf(answer);
  if (Array.isArray(body)) return body;
  if (Array.isArray(body?.data)) return body.data;
  throw new StripeReadError('Stripe answered with something other than a list.');
}

const idOf = (value: unknown): string | null => (typeof value === 'string' ? value : ((value as Row | null)?.id ?? null));

function toPayment(row: Row): Payment {
  const charge = row.latest_charge;
  if (row.status === 'succeeded' && (typeof charge !== 'object' || charge === null)) {
    // Without the charge there's no telling whether the money already went back.
    throw new StripeReadError("Stripe left out the payment's charge.");
  }
  const metadata = row.metadata ?? {};
  return {
    id: row.id,
    status: row.status,
    amountMinor: Number(row.amount_received || row.amount),
    currency: String(row.currency).toLowerCase(),
    created: Number(row.created),
    description: row.description ?? '',
    customerId: idOf(row.customer),
    refundedMinor: Number(charge?.amount_refunded ?? 0),
    disputed: Boolean(charge?.disputed),
    invoiceId: idOf(row.invoice),
    orderId: metadata.order_id ?? metadata.order_number ?? null,
    livemode: Boolean(row.livemode),
  };
}

// Stripe's server wants the account and live or test mode with every read when its tool says so.
async function accountArguments(session: McpSession): Promise<Row> {
  const tool = (await session.listTools()).find(candidate => candidate.name === READ_TOOL);
  if (!tool) throw new StripeReadError("The Stripe sign-in can't read payments.");
  if (!tool.inputSchema?.required?.includes('stripe_context')) return {};
  const accounts = (jsonOf(await session.call('list_available_accounts_or_orgs', {}))?.accounts ?? []) as Array<{ stripe_context: string; livemode: boolean }>;
  const live = accounts.filter(account => account.livemode);
  const usable = live.length > 0 ? live : accounts;
  if (usable.length !== 1) throw new StripeReadError(`The Stripe sign-in opens ${usable.length} accounts, so Magpie can't tell which one to read.`);
  return { stripe_context: usable[0]!.stripe_context, livemode: Boolean(usable[0]!.livemode) };
}

async function openReader(deps: AppsDeps, teamId: number): Promise<StripeReader> {
  const access = await accessFor(deps, teamId, 'stripe');
  if (!access) throw new StripeReadError('Stripe is not connected.');
  const session = await openSession(mcpUrlFor('stripe'), access.token, deps.fetch, READ_TIMEOUT_MS);
  const account = await accountArguments(session);
  const read = (operation: string, parameters: Row) =>
    session.call(READ_TOOL, { stripe_api_operation_id: operation, parameters, ...account });

  return {
    async customerIdsFor(email) {
      const customers = rowsOf(await read('GetCustomers', { email, limit: 10 }));
      // Stripe's filter is exact, and its server may hide the email in the answer. One it shows has to match.
      return customers
        .filter(customer => customer.email === REDACTED || String(customer.email ?? '').toLowerCase() === email.toLowerCase())
        .map(customer => String(customer.id));
    },
    async paymentsOf(customerId) {
      const rows = rowsOf(await read('GetPaymentIntents', { customer: customerId, limit: PAYMENTS_LIMIT, expand: ['data.latest_charge'] }));
      return rows.map(toPayment);
    },
    async payment(id) {
      try {
        const row = jsonOf(await read('GetPaymentIntentsIntent', { id, expand: ['latest_charge'] }));
        if (!row?.id) throw new StripeReadError('Stripe answered without a payment.');
        return toPayment(row);
      } catch (error) {
        if (error instanceof McpError && /no such payment/i.test(error.message)) return null;
        throw error;
      }
    },
    async refundsFor(paymentId) {
      return rowsOf(await read('GetRefunds', { payment_intent: paymentId, limit: REFUNDS_LIMIT })).map(row => ({
        id: String(row.id),
        amountMinor: Number(row.amount),
        status: String(row.status),
        created: Number(row.created),
        failureReason: row.failure_reason ?? null,
      }));
    },
  };
}

// Runs one set of reads, and all of it once more if anything goes wrong.
export async function readStripe<T>(deps: AppsDeps, teamId: number, work: (stripe: StripeReader) => Promise<T>): Promise<T> {
  const attempt = async () => work(await openReader(deps, teamId));
  try {
    return await attempt();
  } catch {
    await new Promise(resolve => setTimeout(resolve, RETRY_AFTER_MS));
  }
  try {
    return await attempt();
  } catch (error) {
    if (error instanceof StripeReadError) throw error;
    throw new StripeReadError((error as Error).message);
  }
}
