import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import type { Db } from '../src/db.js';
import { recordTurn } from '../src/turns.js';
import { recordStep, saveDraft, saveEvent, startRun } from '../src/repo.js';
import { createTestTeam, freshDb, internalApp, internalCall } from './helpers.js';

// Shopify's three privacy webhooks reach the app, which asks the agent for its part through these internal routes.

let db: Db;
let teamId: number;
let synced: number[];

const SHOP = 'acme.myshopify.com';
const EMAIL = 'kim@example.com';
const ORDERS = { orders: [{ name: '#1042', total: '54.00 USD', items: [{ title: 'Blue mug', quantity: 1 }] }] };
const LAST_WEEK = '2026-12-14T00:00:00Z';
// Shopify sends its times down to the nanosecond.
const YESTERDAY = '2026-12-20T00:00:00.123456789Z';

const post = (path: string, body: unknown) =>
  internalApp(db, { enqueueSync: async id => void synced.push(id) }).request(`/internal${path}`, internalCall('POST', body));

async function connectStore(team = teamId, shop = SHOP, at = LAST_WEEK, status = 'connected') {
  await db.query('insert into agent.shopify_stores (team_id, shop, connected_at) values ($1, $2, $3)', [team, shop, at]);
  await db.query(
    `insert into agent.connections (team_id, provider, status, site, access_token_enc, connected_at) values ($1, 'shopify', $4, $2, 'key', $3)
     on conflict (team_id, provider) do update set site = excluded.site, connected_at = excluded.connected_at, status = excluded.status`,
    [team, shop, at, status],
  );
}

// One conversation with everything Magpie saves about it.
async function conversation(id: number, options: { team?: number; lookup?: boolean; verifiedEmail?: string } = {}) {
  const team = options.team ?? teamId;
  const lookup = options.lookup ?? true;
  const reply = `Order #1042 is on its way (${id})`;
  const runId = await startRun(db, { teamId: team, conversationId: id, jobId: `job-${id}`, attempt: 1 });
  await recordStep(db, { runId, name: 'skip', output: { reason: 'paused' }, durationMs: 1 });
  await recordStep(db, {
    runId,
    name: 'brain',
    input: { messageIds: [id] },
    output: { reply, tools: lookup ? ['shopify_orders'] : ['find_knowledge'] },
    durationMs: 1,
  });
  await saveEvent(db, { teamId: team, kind: 'message_created', messageId: id, conversationId: id, payload: { content: 'Where is my order?', sender: { email: EMAIL } } });
  await db.query(
    `insert into agent.conversations (team_id, conversation_id, last_message_id, pending_reply, verified_email, attributes)
     values ($1, $2, $2, $3, $4, '{"topic":"orders"}')`,
    [team, id, reply, options.verifiedEmail ?? null],
  );
  await saveDraft(db, {
    teamId: team, conversationId: id, runId, reply, proposals: [], handoff: null, sources: [], factCheck: null,
    handoffNote: `Kim asks about #1042`, guard: null, verificationEmail: EMAIL,
  });
  await db.query("insert into agent.gaps (team_id, conversation_id, question) values ($1, $2, 'Where is my order?')", [team, id]);
  await recordTurn(db, {
    teamId: team, runId, conversationId: id, inboxId: 3, channel: 'chat', engine: 'parlant', mode: 'draft', outcome: 'drafted', handoff: false,
    labels: ['orders'], costUsd: 0.02, tokensIn: 10, tokensOut: 5, seconds: 1, reply, customerMessage: 'Where is my order?',
    matched: [{ id: 'g1', title: 'Orders', kind: 'policy', method: 'quick', selected: true, rationale: 'Kim asked about #1042' }],
    tools: [{ name: lookup ? 'shopify_orders' : 'find_knowledge', arguments: {}, result: lookup ? ORDERS : {}, refused: false }],
    sources: [], check: null, usage: [],
  });
}

// Every word the agent still holds about one conversation.
async function kept(id: number, team = teamId): Promise<string> {
  const tables = ['events', 'conversations', 'drafts', 'gaps', 'turns'];
  const rows = await Promise.all(
    tables.map(table => db.query(`select * from agent.${table} where team_id = $1 and conversation_id = $2`, [team, id])),
  );
  const steps = await db.query(
    'select s.* from agent.run_steps s join agent.runs r on r.id = s.run_id where r.team_id = $1 and r.conversation_id = $2',
    [team, id],
  );
  return JSON.stringify([...rows, steps].map(result => result.rows));
}

const PERSONAL = /1042|Kim|kim@example\.com|Where is my order/;

beforeEach(async () => {
  db ??= await freshDb();
  await db.query('truncate agent.teams restart identity cascade');
  teamId = (await createTestTeam(db)).teamId;
  synced = [];
});
afterAll(async () => {
  await db?.end();
});

describe('the teams a store belongs to', () => {
  it('lists every account that connected the store, even after it disconnected the app', async () => {
    const second = (await createTestTeam(db, { accountId: 2 })).teamId;
    const other = (await createTestTeam(db, { accountId: 3 })).teamId;
    await connectStore();
    await connectStore(second);
    await connectStore(other, 'other.myshopify.com');
    await db.query('delete from agent.connections where team_id = $1', [second]);

    const response = await post('/shopify/accounts', { shop: SHOP });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ account_ids: [1, 2] });
  });

  it('answers an empty list for a store nobody connected, and refuses a request without one', async () => {
    expect(await (await post('/shopify/accounts', { shop: 'unknown.myshopify.com' })).json()).toEqual({ account_ids: [] });
    expect((await post('/shopify/accounts', {})).status).toBe(422);
  });

  it('needs the internal key', async () => {
    const response = await internalApp(db).request('/internal/shopify/accounts', { method: 'POST', body: JSON.stringify({ shop: SHOP }) });
    expect(response.status).toBe(401);
  });
});

describe('customers/data_request', () => {
  it('gives the order lookups of the conversations asked for and of those verified with the email', async () => {
    await conversation(55);
    await conversation(56, { verifiedEmail: 'Kim@Example.com' });
    await conversation(57, { verifiedEmail: 'someone@example.com' });
    await conversation(58, { lookup: false });

    const response = await post('/accounts/1/shopify/customer-data', { email: EMAIL, conversation_ids: [55, 58] });
    expect(response.status).toBe(200);
    const body = (await response.json()) as any;
    expect(body.conversation_ids).toEqual([55, 56, 58]);
    expect(body.lookups).toEqual([
      { conversation_id: 55, at: expect.stringMatching(/Z$/), result: ORDERS },
      { conversation_id: 56, at: expect.stringMatching(/Z$/), result: ORDERS },
    ]);
  });

  it('leaves out a chat where someone typed the email but never proved it is theirs', async () => {
    await conversation(56);
    await db.query('update agent.conversations set verify_email = $1', [EMAIL]);
    const body = await (await post('/accounts/1/shopify/customer-data', { email: EMAIL, conversation_ids: [] })).json();
    expect(body).toEqual({ conversation_ids: [], lookups: [] });
  });

  it('never reads another team', async () => {
    const second = (await createTestTeam(db, { accountId: 2 })).teamId;
    await conversation(55, { team: second, verifiedEmail: EMAIL });
    const body = await (await post('/accounts/1/shopify/customer-data', { email: EMAIL, conversation_ids: [55] })).json();
    expect(body).toEqual({ conversation_ids: [55], lookups: [] });
  });

  it('answers empty for an account Magpie was never turned on for, and without an email', async () => {
    await conversation(56, { verifiedEmail: EMAIL });
    const empty = { conversation_ids: [], lookups: [] };
    expect(await (await post('/accounts/99/shopify/customer-data', { email: EMAIL, conversation_ids: [] })).json()).toEqual(empty);
    expect(await (await post('/accounts/1/shopify/customer-data', { email: null, conversation_ids: [] })).json()).toEqual(empty);
  });
});

describe('customers/redact', () => {
  it('clears what Magpie kept about the customer and leaves everyone else alone', async () => {
    await conversation(55);
    await conversation(56, { verifiedEmail: EMAIL });
    await conversation(57);

    const response = await post('/accounts/1/shopify/customer-redact', { email: EMAIL, conversation_ids: [55] });
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ conversation_ids: [55, 56] });

    expect(await kept(55)).not.toMatch(PERSONAL);
    expect(await kept(56)).not.toMatch(PERSONAL);
    expect(await kept(57)).toMatch(PERSONAL);
  });

  it('keeps the counts, the costs and why a turn was skipped', async () => {
    await conversation(55);
    await post('/accounts/1/shopify/customer-redact', { email: null, conversation_ids: [55] });

    const turn = (await db.query('select cost_usd, outcome, labels, matched, tools from agent.turns')).rows[0];
    expect(turn).toMatchObject({ cost_usd: '0.02000', outcome: 'drafted', labels: ['orders'], tools: [] });
    expect(turn.matched).toEqual([{ id: 'g1', title: 'Orders', kind: 'policy', method: 'quick', selected: true, rationale: null }]);
    const steps = (await db.query('select name, input, output from agent.run_steps order by id')).rows;
    expect(steps).toEqual([
      { name: 'skip', input: null, output: { reason: 'paused' } },
      { name: 'brain', input: null, output: null },
    ]);
    // The newest message stays marked as handled, so Magpie doesn't answer it again.
    expect((await db.query('select last_message_id from agent.conversations')).rows[0].last_message_id).toBe('55');
  });

  it('removes questions only this customer asked, and what a teammate told them', async () => {
    const other = 57;
    await conversation(55);
    await conversation(other);
    const add = async (question: string, ids: number[]) => {
      const { rows } = await db.query("insert into agent.answers (team_id, question, topic, kind, options) values ($1, $2, 'Topic', 'missing', $3) returning id", [
        teamId,
        question,
        JSON.stringify(ids.map(id => ({ answer: `Told ${id}`, title: '', url: null, conversation_id: id }))),
      ]);
      await db.query('update agent.gaps set answer_id = $2 where conversation_id = any($1::bigint[])', [ids, rows[0].id]);
    };
    await add('Both?', [55, other]);
    await add('Only 55?', [55]);
    await db.query("update agent.gaps set answer_id = (select id from agent.answers where question = 'Both?') where conversation_id = $1", [other]);
    await post('/accounts/1/shopify/customer-redact', { email: null, conversation_ids: [55] });
    const left = (await db.query('select question, options from agent.answers')).rows;
    expect(left).toEqual([{ question: 'Both?', options: [{ answer: 'Told 57', title: '', url: null, conversation_id: other }] }]);
  });

  it('takes back a draft nobody sent yet', async () => {
    await conversation(55);
    await post('/accounts/1/shopify/customer-redact', { email: null, conversation_ids: [55] });
    expect((await db.query('select status, reply from agent.drafts')).rows).toEqual([{ status: 'replaced', reply: null }]);
  });

  it('clears test answers and AI edit requests made from the conversation', async () => {
    await conversation(55);
    await db.query("insert into agent.eval_runs (team_id) values ($1)", [teamId]);
    await db.query("insert into agent.eval_cases (eval_run_id, conversation_id, question, reference, verdict) values (1, 55, 'Where is my order?', '#1042', 'same')");
    await db.query("insert into agent.change_sets (team_id, origin, request, turn_id) values ($1, 'ask', 'Kim asked about #1042', 1)", [teamId]);
    await db.query("insert into agent.changes (set_id, team_id, position, section, op, reason) values (1, $1, 0, 'guidance', 'add', 'Kim asked')", [teamId]);

    await post('/accounts/1/shopify/customer-redact', { email: null, conversation_ids: [55] });

    expect((await db.query('select count(*)::int as n from agent.eval_cases')).rows[0].n).toBe(0);
    expect((await db.query('select request from agent.change_sets')).rows[0].request).toBeNull();
    expect((await db.query('select reason from agent.changes')).rows[0].reason).toBe('');
  });

  it('also clears a chat where the email was typed but never proved', async () => {
    await conversation(56);
    await db.query('update agent.conversations set verify_email = $1', [EMAIL]);
    await post('/accounts/1/shopify/customer-redact', { email: EMAIL, conversation_ids: [] });
    expect(await kept(56)).not.toMatch(PERSONAL);
  });

  it('is safe to repeat and to run for a customer Magpie never met', async () => {
    await conversation(55);
    for (let time = 0; time < 2; time += 1) {
      expect((await post('/accounts/1/shopify/customer-redact', { email: EMAIL, conversation_ids: [55] })).status).toBe(200);
    }
    const unknown = await post('/accounts/1/shopify/customer-redact', { email: 'nobody@example.com', conversation_ids: [] });
    expect(await unknown.json()).toEqual({ conversation_ids: [] });
    expect((await post('/accounts/99/shopify/customer-redact', { email: EMAIL, conversation_ids: [] })).status).toBe(200);
  });
});

describe('shop/redact', () => {
  const redact = (triggeredAt = YESTERDAY, shop = SHOP) => post('/shopify/shop-redact', { shop, triggered_at: triggeredAt });
  const count = async (table: string) => (await db.query(`select count(*)::int as n from agent.${table}`)).rows[0].n;

  async function importProducts(team = teamId) {
    const source = await db.query("insert into agent.knowledge_sources (team_id, kind, status) values ($1, 'shopify', 'ready') returning id", [team]);
    await db.query("insert into agent.knowledge_documents (source_id, title, body) values ($1, 'Blue mug', '12 USD')", [source.rows[0].id]);
  }

  it('deletes the store keys and products and clears the order lookups', async () => {
    await connectStore();
    await importProducts();
    await conversation(55);
    await conversation(58, { lookup: false });

    const response = await redact();
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ account_ids: [1] });

    expect(await count('connections')).toBe(0);
    expect(await count('knowledge_documents')).toBe(0);
    expect(await count('shopify_stores')).toBe(0);
    expect(await kept(55)).not.toMatch(PERSONAL);
    // No Shopify data was used here, so it stays.
    expect(await kept(58)).toMatch(/Where is my order/);
    expect(synced).toEqual([teamId]);
  });

  it('still finds the store after the team disconnected it', async () => {
    await connectStore();
    await importProducts();
    await conversation(55);
    await db.query('delete from agent.connections');
    await redact();
    expect(await count('knowledge_sources')).toBe(0);
    expect(await kept(55)).not.toMatch(PERSONAL);
  });

  it('leaves a store alone when it was connected again after the request', async () => {
    await connectStore(teamId, SHOP, '2026-12-21T00:00:00Z');
    await importProducts();
    await conversation(55);
    expect(await (await redact()).json()).toEqual({ account_ids: [] });
    expect(await count('connections')).toBe(1);
    expect(await count('knowledge_sources')).toBe(1);
    expect(await kept(55)).toMatch(PERSONAL);
  });

  it('keeps the keys and products of the store the team moved to', async () => {
    await connectStore();
    await conversation(55);
    await db.query("update agent.runs set started_at = '2026-12-15T00:00:00Z'");
    await connectStore(teamId, 'new-store.myshopify.com', '2026-12-16T00:00:00Z');
    await importProducts();
    await conversation(56);

    await redact();
    expect((await db.query('select site from agent.connections')).rows).toEqual([{ site: 'new-store.myshopify.com' }]);
    expect(await count('knowledge_sources')).toBe(1);
    expect((await db.query('select shop from agent.shopify_stores')).rows).toEqual([{ shop: 'new-store.myshopify.com' }]);
    expect(await kept(55)).not.toMatch(PERSONAL);
    expect(await kept(56)).toMatch(PERSONAL);
    expect(synced).toEqual([]);
  });

  it('does nothing for a store nobody connected, and refuses a bad request', async () => {
    expect(await (await redact(YESTERDAY, 'unknown.myshopify.com')).json()).toEqual({ account_ids: [] });
    expect((await redact('yesterday')).status).toBe(422);
  });
});
