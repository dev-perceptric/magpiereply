import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import type { Db } from '../src/db.js';
import { saveSection } from '../src/train/sections.js';
import { freshDb, internalApp, internalCall } from './helpers.js';

let db: Db;
const ACCOUNT_ID = 4;
const BOT_ID = 7;
const WEEKS = 8;

type Overview = {
  last_30_days: { conversations: number; solved_by_magpie: number; handed_off: number };
  previous_30_days: { conversations: number; solved_by_magpie: number };
  weeks: Array<{ start: string; conversations: number; solved_by_magpie: number }>;
  needs: Array<{ kind: string; title: string; detail: string; link: string }>;
  top_labels: Array<{ label: string; conversations: number }>;
  month: { cost_usd: string; cap_usd: string };
};

const overview = async () =>
  (await (await internalApp(db).request(`/internal/accounts/${ACCOUNT_ID}/overview`, internalCall('GET'))).json()) as Overview;

beforeEach(async () => {
  db ??= await freshDb();
  await db.query('truncate agent.teams restart identity cascade');
  await internalApp(db).request(`/internal/accounts/${ACCOUNT_ID}/connect`, internalCall('POST', { name: 'Acme', bot_id: BOT_ID, bot_token: 't', bot_secret: 's' }));
});

afterAll(async () => {
  await db?.end();
});

describe('the overview', () => {
  it('overview lists a failed source', async () => {
    await db.query(
      "insert into agent.knowledge_sources (team_id, kind, url, status, error) values (1, 'website', 'https://help.acme.com', 'failed', 'The site answered 403.')",
    );
    const body = await overview();
    expect(body.needs[0]).toEqual({
      kind: 'source_failed',
      title: "Magpie couldn't read https://help.acme.com",
      detail: 'The site answered 403.',
      link: 'knowledge',
    });
  });

  it('overview names a failed import by its app, and a Zendesk import by its address', async () => {
    await db.query(
      `insert into agent.knowledge_sources (team_id, kind, url, status, error)
       values (1, 'shopify', null, 'failed', 'Sign in to Shopify again.'),
              (1, 'confluence', null, 'failed', 'Sign in to Confluence again.'),
              (1, 'zendesk', 'https://help.acme.com', 'failed', 'Nothing to import was found.')`,
    );
    const body = await overview();
    expect(body.needs.filter(need => need.kind === 'source_failed').map(need => need.title)).toEqual([
      "Magpie couldn't read Shopify",
      "Magpie couldn't read Confluence",
      "Magpie couldn't read https://help.acme.com",
    ]);
  });

  it('overview lists failed lookup apps but not import-only apps', async () => {
    await db.query(
      `insert into agent.connections (team_id, provider, status, error, access_token_enc)
       values (1, 'notion', 'failed', 'The sign-in expired. Connect again.', 'x'), (1, 'stripe', 'failed', 'The sign-in expired. Connect again.', 'x')`,
    );
    const body = await overview();
    expect(body.needs.filter(need => need.kind === 'app_failed')).toEqual([
      { kind: 'app_failed', title: 'Stripe stopped working', detail: 'The sign-in expired. Connect again.', link: 'knowledge' },
    ]);
  });

  it('overview lists unpublished Train changes', async () => {
    const teamId = (await db.query('select id from agent.teams')).rows[0].id as number;
    await saveSection(db, teamId, 'basics', { name: 'Pip', tone: 'warm', length: 'standard' }, null);
    const body = await overview();
    expect(body.needs).toContainEqual(expect.objectContaining({ kind: 'unpublished', link: 'train' }));
  });

  it('overview has 8 weeks', async () => {
    await db.query(
      `insert into agent.conversations (team_id, conversation_id, created_at, resolved_at, auto_replies)
       values (1, 1, now(), now(), 1), (1, 2, now() - interval '40 days', null, 0)`,
    );
    const body = await overview();
    expect(body.weeks).toHaveLength(WEEKS);
    expect(body.weeks.reduce((sum, week) => sum + week.conversations, 0)).toBe(2);
    expect(body.weeks.filter(week => week.conversations === 0).every(week => week.solved_by_magpie === 0)).toBe(true);
    expect(body.weeks[WEEKS - 1]!.solved_by_magpie).toBe(1);
    expect(body.last_30_days).toEqual({ conversations: 1, solved_by_magpie: 1, handed_off: 0 });
    expect(body.previous_30_days).toEqual({ conversations: 1, solved_by_magpie: 0 });
  });

  it('overview counts top labels once per conversation over 30 days, five at most', async () => {
    const turn = (conversation: number, labels: string[], age = '1 day') =>
      db.query(
        `insert into agent.turns (team_id, conversation_id, channel, engine, mode, outcome, labels, created_at)
         values (1, $1, 'chat', 'magpie', 'auto', 'replied', $2, now() - $3::interval)`,
        [conversation, labels, age],
      );
    await turn(1, ['refund', 'vip']);
    await turn(1, ['refund']);
    await turn(2, ['refund']);
    await turn(3, ['shipping']);
    await turn(4, ['old'], '40 days');
    for (const name of ['a', 'b', 'c', 'd']) await turn(9, [name]);
    await internalApp(db).request('/internal/accounts/5/connect', internalCall('POST', { name: 'Other', bot_id: 8, bot_token: 't', bot_secret: 's' }));
    await db.query("insert into agent.turns (team_id, conversation_id, channel, engine, mode, outcome, labels) values (2, 1, 'chat', 'magpie', 'auto', 'replied', '{refund,refund2}')");
    const body = await overview();
    expect(body.top_labels[0]).toEqual({ label: 'refund', conversations: 2 });
    expect(body.top_labels).toHaveLength(5);
    expect(body.top_labels.map(row => row.label)).not.toContain('old');
  });

  it('overview month total matches monthSpend and shows the cap', async () => {
    await db.query("insert into agent.runs (team_id, conversation_id, status, cost_usd) values (1, 5, 'done', 1.5)");
    await db.query("update agent.teams set monthly_cap_usd = 25 where id = 1");
    const body = await overview();
    expect(body.month).toEqual({ cost_usd: '1.50000', cap_usd: '25.00' });
  });
});
