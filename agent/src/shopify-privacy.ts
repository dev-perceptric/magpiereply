import { Hono } from 'hono';
import { z } from 'zod';
import type { Db } from './db.js';
import { inTransaction } from './db.js';
import type { InternalDeps } from './internal.js';
import { getAccountState } from './repo.js';

// The agent's part of Shopify's three privacy webhooks. The app receives them (POST /webhooks/shopify), checks the
// signature and calls these routes. The agent holds what Magpie looked up in a store: orders, in its own records of a
// conversation. Those are blanked, never the conversation itself, which lives in the app and is the team's.

const HTTP_UNPROCESSABLE = 422;
const ORDERS_TOOL = 'shopify_orders';

const Shop = z.string().trim().toLowerCase().min(1).max(255);
const ShopBody = z.object({ shop: Shop });
const ShopRedactBody = z.object({ shop: Shop, triggered_at: z.string().datetime({ offset: true }) });
const AccountId = z.coerce.number().int().positive();
const CustomerBody = z.object({
  email: z.string().trim().max(320).nullable(),
  conversation_ids: z.array(z.number().int().positive()),
});

type Queryable = Pick<Db, 'query'>;

// The conversations asked for, and those where the customer proved the email is theirs with a code. `claimed` adds
// those where someone typed the email without proving it: right for deleting it, wrong for handing data over.
async function customerConversations(db: Db, teamId: number, email: string | null, ids: number[], claimed: boolean): Promise<number[]> {
  const verified = email
    ? await db.query<{ conversation_id: string }>(
        `select conversation_id from agent.conversations
         where team_id = $1 and (lower(verified_email) = lower($2) or ($3 and lower(verify_email) = lower($2)))`,
        [teamId, email, claimed],
      )
    : { rows: [] };
  return [...new Set([...ids, ...verified.rows.map(row => Number(row.conversation_id))])].sort((a, b) => a - b);
}

// Blanks what Magpie saved about these conversations. Counts, costs and which message was handled stay, so Spend and
// Sessions still add up and Magpie doesn't answer an old message again. Safe to run twice.
async function blankConversations(client: Queryable, teamId: number, ids: number[]): Promise<void> {
  if (ids.length === 0) return;
  const scope = [teamId, ids];
  const here = 'team_id = $1 and conversation_id = any($2::bigint[])';
  const sets = `select s.id from agent.change_sets s join agent.turns t on t.id = s.turn_id where t.team_id = $1 and t.conversation_id = any($2::bigint[])`;
  await client.query(`update agent.changes set reason = '' where set_id in (${sets})`, scope);
  await client.query(`update agent.change_sets set request = null where id in (${sets})`, scope);
  await client.query(
    `update agent.turns set reply = null, customer_message = null, tools = '[]', "check" = null,
       matched = (select coalesce(jsonb_agg(m || '{"rationale": null}'::jsonb), '[]') from jsonb_array_elements(matched) m)
     where ${here}`,
    scope,
  );
  await client.query(
    `update agent.drafts set reply = null, sent_content = null, proposals = '[]', handoff = null, handoff_note = null, fact_check = null,
       guard = null, verification_email = null, status = case when status = 'pending' then 'replaced' else status end
     where ${here}`,
    scope,
  );
  // A skip step only says why Magpie stayed out; Activity shows it.
  await client.query(
    `update agent.run_steps set input = null, output = null
     where name <> 'skip' and run_id in (select id from agent.runs where ${here})`,
    scope,
  );
  await client.query(`update agent.events set payload = '{}' where ${here}`, scope);
  await client.query(
    `update agent.conversations set pending_note = null, pending_reply = null, pending_reply_draft_id = null, attributes = '{}',
       verify_email = null, verify_code_hash = null, verify_expires_at = null, verified_email = null
     where ${here}`,
    scope,
  );
  // The payment, amount, status and who decided stay, as the record of the money.
  const actions = `select id from agent.actions where ${here}`;
  await client.query(`update agent.action_messages set content = '', next_try_at = null where action_id in (${actions})`, scope);
  await client.query(`update agent.action_events set detail = '{}' where action_id in (${actions})`, scope);
  await client.query(`update agent.actions set customer_email = null, details = '{}', customer_message = '' where ${here}`, scope);
  // An open question only these chats asked goes with them. An answer the team wrote is the team's.
  await client.query(
    `delete from agent.answers a where a.team_id = $1 and a.kind in ('missing', 'live', 'skipped') and a.answer = ''
       and exists (select 1 from agent.gaps g where g.answer_id = a.id and g.conversation_id = any($2::bigint[]))
       and not exists (select 1 from agent.gaps g where g.answer_id = a.id and g.conversation_id <> all($2::bigint[]))`,
    scope,
  );
  await client.query(
    `update agent.answers set options = (
       select coalesce(jsonb_agg(o), '[]') from jsonb_array_elements(options) o
        where o ->> 'conversation_id' is null or (o ->> 'conversation_id')::bigint <> all($2::bigint[]))
     where team_id = $1 and exists (select 1 from jsonb_array_elements(options) o where (o ->> 'conversation_id')::bigint = any($2::bigint[]))`,
    scope,
  );
  await client.query(`delete from agent.gaps where ${here}`, scope);
  await client.query(`delete from agent.pictures_read where ${here}`, scope);
  await client.query(
    `delete from agent.eval_cases where conversation_id = any($2::bigint[]) and eval_run_id in (select id from agent.eval_runs where team_id = $1)`,
    scope,
  );
}

// Deletes one store's data from one team: its keys, its imported products and the orders Magpie looked up.
async function redactStore(db: Db, teamId: number, shop: string): Promise<{ productsGone: boolean }> {
  return inTransaction(db, async client => {
    // A team that moved to another store keeps that store's keys, products and later lookups.
    const moved = await client.query<{ connected_at: Date }>(
      `select s.connected_at from agent.shopify_stores s
       join agent.connections c on c.team_id = s.team_id and c.provider = 'shopify' and c.site = s.shop and c.status <> 'pending'
       where s.team_id = $1 and s.shop <> $2`,
      [teamId, shop],
    );
    const movedAt = moved.rows[0]?.connected_at ?? null;
    if (!movedAt) {
      await client.query("delete from agent.connections where team_id = $1 and provider = 'shopify'", [teamId]);
      await client.query("delete from agent.knowledge_sources where team_id = $1 and kind = 'shopify'", [teamId]);
    }
    // The steps outlive the turns, which are purged after a while.
    const lookups = await client.query<{ conversation_id: string }>(
      `select distinct r.conversation_id from agent.runs r join agent.run_steps s on s.run_id = r.id
       where r.team_id = $1 and s.name = 'brain' and s.output -> 'tools' ? $2 and ($3::timestamptz is null or r.started_at < $3)`,
      [teamId, ORDERS_TOOL, movedAt],
    );
    await blankConversations(client, teamId, lookups.rows.map(row => Number(row.conversation_id)));
    return { productsGone: !movedAt };
  });
}

// Mounted under /internal, so the internal key was already checked.
export function shopifyPrivacyRoutes(deps: Pick<InternalDeps, 'db' | 'enqueueSync'>): Hono {
  const routes = new Hono();

  routes.post('/shopify/accounts', async c => {
    const body = ShopBody.safeParse(await c.req.json().catch(() => null));
    if (!body.success) return c.json({ error: 'invalid request' }, HTTP_UNPROCESSABLE);
    const result = await deps.db.query<{ account_id: string }>(
      'select t.account_id from agent.shopify_stores s join agent.teams t on t.id = s.team_id where s.shop = $1 order by t.account_id',
      [body.data.shop],
    );
    return c.json({ account_ids: result.rows.map(row => Number(row.account_id)) });
  });

  routes.post('/shopify/shop-redact', async c => {
    const body = ShopRedactBody.safeParse(await c.req.json().catch(() => null));
    if (!body.success) return c.json({ error: 'invalid request' }, HTTP_UNPROCESSABLE);
    // A store connected again after the request was made is in use, so an old request must not touch it.
    const stores = await deps.db.query<{ team_id: string; account_id: string }>(
      `select s.team_id, t.account_id from agent.shopify_stores s join agent.teams t on t.id = s.team_id
       where s.shop = $1 and s.connected_at <= $2 order by t.account_id`,
      [body.data.shop, body.data.triggered_at],
    );
    for (const store of stores.rows) {
      const teamId = Number(store.team_id);
      const { productsGone } = await redactStore(deps.db, teamId, body.data.shop);
      if (productsGone) await deps.enqueueSync(teamId);
      // Forgotten last, so a retry after a failure still finds the store.
      await deps.db.query('delete from agent.shopify_stores where team_id = $1 and shop = $2 and connected_at <= $3', [teamId, body.data.shop, body.data.triggered_at]);
    }
    return c.json({ account_ids: stores.rows.map(row => Number(row.account_id)) });
  });

  routes.post('/accounts/:accountId/shopify/customer-data', async c => {
    const accountId = AccountId.safeParse(c.req.param('accountId'));
    const body = CustomerBody.safeParse(await c.req.json().catch(() => null));
    if (!accountId.success || !body.success) return c.json({ error: 'invalid request' }, HTTP_UNPROCESSABLE);
    const state = await getAccountState(deps.db, accountId.data);
    if (!state) return c.json({ conversation_ids: body.data.conversation_ids, lookups: [] });
    const ids = await customerConversations(deps.db, state.teamId, body.data.email, body.data.conversation_ids, false);
    const lookups = await deps.db.query<{ conversation_id: string; created_at: Date; result: unknown }>(
      `select t.conversation_id, t.created_at, tool -> 'result' as result
       from agent.turns t, jsonb_array_elements(t.tools) tool
       where t.team_id = $1 and t.conversation_id = any($2::bigint[]) and tool ->> 'name' = $3
       order by t.conversation_id, t.id`,
      [state.teamId, ids, ORDERS_TOOL],
    );
    return c.json({
      conversation_ids: ids,
      lookups: lookups.rows.map(row => ({ conversation_id: Number(row.conversation_id), at: row.created_at.toISOString(), result: row.result })),
    });
  });

  routes.post('/accounts/:accountId/shopify/customer-redact', async c => {
    const accountId = AccountId.safeParse(c.req.param('accountId'));
    const body = CustomerBody.safeParse(await c.req.json().catch(() => null));
    if (!accountId.success || !body.success) return c.json({ error: 'invalid request' }, HTTP_UNPROCESSABLE);
    const state = await getAccountState(deps.db, accountId.data);
    if (!state) return c.json({ conversation_ids: [] });
    const ids = await customerConversations(deps.db, state.teamId, body.data.email, body.data.conversation_ids, true);
    await inTransaction(deps.db, client => blankConversations(client, state.teamId, ids));
    return c.json({ conversation_ids: ids });
  });

  return routes;
}
