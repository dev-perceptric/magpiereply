import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import type { Db } from '../src/db.js';
import { deploySummaryFor, setupFor } from '../src/setup.js';
import { createTestTeam, freshDb, internalApp, internalCall } from './helpers.js';

let db: Db;
let teamId: number;
const ACCOUNT_ID = 1;

beforeEach(async () => {
  db ??= await freshDb();
  await db.query('truncate agent.teams restart identity cascade');
  ({ teamId } = await createTestTeam(db, { accountId: ACCOUNT_ID }));
  await db.query('delete from agent.inbox_settings');
});

afterAll(async () => {
  await db?.end();
});

const NONE = { channel_on: false, content: false, tone: false, preview: false };

async function saveLive(section: string, value: unknown) {
  await db.query("insert into agent.train_sections (team_id, state, section, value) values ($1, 'live', $2, $3::jsonb)", [
    teamId,
    section,
    JSON.stringify(value),
  ]);
}

describe('setup steps', () => {
  it('a new team has no steps done', async () => {
    expect(await setupFor(db, teamId)).toEqual(NONE);
  });

  it('each step turns done on its own fact', async () => {
    await db.query("insert into agent.inbox_settings (team_id, inbox_id, mode) values ($1, 3, 'draft')", [teamId]);
    expect(await setupFor(db, teamId)).toEqual({ ...NONE, channel_on: true });
    await db.query("update agent.inbox_settings set mode = 'off'");
    expect(await setupFor(db, teamId)).toEqual(NONE);

    await db.query("insert into agent.knowledge_sources (team_id, kind, url, status) values ($1, 'website', 'https://a.com', 'reading')", [teamId]);
    expect(await setupFor(db, teamId)).toEqual(NONE);
    await db.query("update agent.knowledge_sources set status = 'ready'");
    expect(await setupFor(db, teamId)).toEqual({ ...NONE, content: true });
    await db.query('update agent.knowledge_sources set use_for_magpie = false');
    expect(await setupFor(db, teamId)).toEqual(NONE);
    await db.query("insert into agent.portals (team_id, slug, name, articles) values ($1, 'help', 'Help', 3)", [teamId]);
    expect(await setupFor(db, teamId)).toEqual({ ...NONE, content: true });
    await db.query('delete from agent.portals');

    await db.query("insert into agent.train_sections (team_id, state, section, value) values ($1, 'draft', 'basics', '{}'::jsonb)", [teamId]);
    expect(await setupFor(db, teamId)).toEqual(NONE);
    await saveLive('basics', { name: 'Maggie', tone: 'friendly', length: 'standard' });
    expect(await setupFor(db, teamId)).toEqual({ ...NONE, tone: true });
    await db.query('delete from agent.train_sections');

    await db.query("insert into agent.usage (team_id, kind) values ($1, 'preview')", [teamId]);
    expect(await setupFor(db, teamId)).toEqual({ ...NONE, preview: true });
  });
});

describe('deploy summary', () => {
  it('deploy summary counts only what Magpie uses', async () => {
    await db.query(
      `insert into agent.knowledge_sources (team_id, kind, url, file_name, title, use_for_magpie) values
       ($1, 'website', 'https://a.com', null, null, true),
       ($1, 'website', 'https://b.com', null, null, false),
       ($1, 'file', null, 'a.pdf', null, true),
       ($1, 'snippet', null, null, 'Hours', true),
       ($1, 'snippet', null, null, 'Returns', true),
       ($1, 'zendesk', 'https://acme.zendesk.com', null, null, true),
       ($1, 'notion', null, null, null, false)`,
      [teamId],
    );
    await db.query(
      `insert into agent.portals (team_id, slug, name, articles, use_for_magpie) values
       ($1, 'help', 'Help', 12, true), ($1, 'dev', 'Dev', 5, true), ($1, 'old', 'Old', 40, false)`,
      [teamId],
    );
    const item = (id: string, enabled: boolean) => ({ id, text: id, title: id, category: 'other', name: id, enabled });
    await saveLive('guidance', { items: [item('g1', true), item('g2', false), item('g3', true)] });
    await saveLive('escalation', { rules: [item('r1', true), item('r2', false)], guidance: [item('e1', true)] });
    await saveLive('procedures', { items: [item('p1', true), item('p2', false)] });
    await db.query(
      "insert into agent.train_sections (team_id, state, section, value) values ($1, 'draft', 'procedures', $2::jsonb)",
      [teamId, JSON.stringify({ items: [item('d1', true), item('d2', true), item('d3', true)] })],
    );

    expect(await deploySummaryFor(db, teamId)).toEqual({
      content: { websites: 1, files: 1, snippets: 2, imports: 1, articles: 17 },
      guidance: 2,
      rules: 1,
      procedures: 1,
    });
  });
});

describe('setup and deploy routes', () => {
  it('both routes answer 404 without a team', async () => {
    for (const path of ['setup', 'deploy']) {
      const response = await internalApp(db).request(`/internal/accounts/99/${path}`, internalCall('GET'));
      expect(response.status).toBe(404);
    }
  });

  it('both routes answer for a team', async () => {
    const setup = await internalApp(db).request(`/internal/accounts/${ACCOUNT_ID}/setup`, internalCall('GET'));
    expect(await setup.json()).toEqual({ steps: NONE });
    const deploy = await internalApp(db).request(`/internal/accounts/${ACCOUNT_ID}/deploy`, internalCall('GET'));
    expect(await deploy.json()).toEqual({
      content: { websites: 0, files: 0, snippets: 0, imports: 0, articles: 0 },
      guidance: 0,
      rules: 0,
      procedures: 0,
    });
  });
});
