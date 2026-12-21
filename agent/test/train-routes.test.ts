import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import type { Db } from '../src/db.js';
import { AppApiError, type AppClient } from '../src/chatwoot.js';
import type { AppContact } from '../src/train/customer-data.js';
import { unpublishedSections } from '../src/train/sections.js';
import type { Procedure } from '../src/train/types.js';
import { trainForBrain } from '../src/train/for-brain.js';
import { POLICY_DEFAULTS, createTestTeam, freshDb, internalApp, internalCall } from './helpers.js';

const ACCOUNT = 42;
const BASICS = { name: 'Pip', tone: 'warm', length: 'short' };
const base = `/internal/accounts/${ACCOUNT}/train`;
const basicsPath = `${base}/basics`;

let db: Db;
let teamId: number;
let app: ReturnType<typeof internalApp>;
const call = (method: string, path: string, body?: unknown) => app.request(path, internalCall(method, body));

describe('train routes', () => {
  beforeEach(async () => {
    db = await freshDb();
    teamId = (await createTestTeam(db, { accountId: ACCOUNT })).teamId;
    app = internalApp(db);
  });
  afterAll(async () => {
    await db?.end();
  });

  it('PUT then GET a train section', async () => {
    const put = await call('PUT', basicsPath, { value: BASICS, updated_at: null });
    expect(put.status).toBe(200);
    const body = await (await call('GET', basicsPath)).json();
    expect(body.draft.value).toEqual(BASICS);
    expect(body.live.value).toEqual({ name: 'Magpie', tone: 'neutral', length: 'standard' });
    expect(body.unpublished).toBe(true);
  });

  it('PUT train section answers 409 on a stale updated_at', async () => {
    const first = await (await call('PUT', basicsPath, { value: BASICS, updated_at: null })).json();
    await call('PUT', basicsPath, { value: { ...BASICS, name: 'B' }, updated_at: first.draft.updated_at });
    const stale = await call('PUT', basicsPath, { value: { ...BASICS, name: 'C' }, updated_at: first.draft.updated_at });
    expect(stale.status).toBe(409);
    expect(await stale.json()).toEqual({ error: 'Someone else changed this. Reload to see their changes.' });
  });

  it('PUT answers 422 with the limit sentence', async () => {
    const res = await call('PUT', basicsPath, { value: { ...BASICS, name: 'x'.repeat(41) }, updated_at: null });
    expect(res.status).toBe(422);
    expect(await res.json()).toEqual({ error: 'The name can be 40 characters at most.' });
  });

  it('PUT answers 422 for a body without a value', async () => {
    expect((await call('PUT', basicsPath, { updated_at: null })).status).toBe(422);
  });

  it('unknown section answers 404', async () => {
    expect((await call('GET', `${base}/skills`)).status).toBe(404);
    expect((await call('PUT', `${base}/skills`, { value: {}, updated_at: null })).status).toBe(404);
  });

  it('an account without a team answers 404', async () => {
    expect((await call('GET', `/internal/accounts/999/train/basics`)).status).toBe(404);
    expect((await call('GET', `/internal/accounts/999/train`)).status).toBe(404);
    expect((await call('POST', `/internal/accounts/999/train/publish`)).status).toBe(404);
  });

  it('publish takes a note and answers the release', async () => {
    await call('PUT', basicsPath, { value: BASICS, updated_at: null });
    const res = await call('POST', `${base}/publish`, { note: 'Hi', by: 'Ana' });
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.release.number).toBe(1);
    expect(body.release.note).toBe('Hi');
    expect(body.release.by).toBe('Ana');
  });

  it('publish rejects a note over 300 characters', async () => {
    const res = await call('POST', `${base}/publish`, { note: 'x'.repeat(301) });
    expect(res.status).toBe(422);
  });

  it('GET releases lists newest first with the live number', async () => {
    await call('PUT', basicsPath, { value: BASICS, updated_at: null });
    await call('POST', `${base}/publish`, { note: 'one' });
    const draft = await (await call('GET', basicsPath)).json();
    await call('PUT', basicsPath, { value: { ...BASICS, name: 'Bo' }, updated_at: draft.draft.updated_at });
    await call('POST', `${base}/publish`, { note: 'two' });
    const body = await (await call('GET', `${base}/releases`)).json();
    expect(body.releases.map((r: { number: number }) => r.number)).toEqual([2, 1]);
    expect(body.live).toBe(2);
    const back = await call('POST', `${base}/releases/1/rollback`, { by: 'Ana' });
    expect(back.status).toBe(200);
    expect((await back.json()).release).toMatchObject({ number: 3, rolled_back_from: 1 });
  });

  it('rollback of a missing version answers 404', async () => {
    const res = await call('POST', `${base}/releases/9/rollback`);
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: "That version doesn't exist." });
  });

  it('lists unpublished sections, then publish makes every section live', async () => {
    await call('PUT', basicsPath, { value: BASICS, updated_at: null });
    expect(await (await call('GET', base)).json()).toEqual({ unpublished: ['basics'] });
    const res = await call('POST', `${base}/publish`);
    const published = await res.json();
    expect(published).toMatchObject({ published: ['basics'], unpublished: [] });
    expect(published.release.number).toBe(1);
    expect(await (await call('GET', base)).json()).toEqual({ unpublished: [] });
    expect((await (await call('GET', basicsPath)).json()).unpublished).toBe(false);
  });

  describe('customer data', () => {
    const CONTACT: AppContact = { id: 9, name: 'Ada', email: 'ada@example.com', additional_attributes: { city: 'Toronto' }, custom_attributes: { plan: 'Pro' } };
    const previewPath = `${base}/customer_data/preview`;
    const withContact = (getContact: AppClient['getContact']) => {
      app = internalApp(db, { appClientFor: () => ({ getContact }) as unknown as AppClient });
    };

    it('GET customer_data lists the built-in fields', async () => {
      const body = await (await call('GET', `${base}/customer_data`)).json();
      expect(body.fields.map((f: { key: string }) => f.key)).toContain('browser_language');
      expect(body.draft.value.enabled).toEqual(['name', 'email', 'city', 'country', 'browser_language']);
    });

    it('other sections have no fields key', async () => {
      expect(await (await call('GET', basicsPath)).json()).not.toHaveProperty('fields');
    });

    it('preview answers the facts for a contact, from the draft or the live copy', async () => {
      withContact(async () => CONTACT);
      await call('PUT', `${base}/customer_data`, { value: { enabled: ['name', 'custom:plan', 'phone'], labels: { plan: 'Plan' } }, updated_at: null });
      const draft = await call('POST', previewPath, { contact_id: 9, use_draft: true });
      expect(await draft.json()).toEqual({
        facts: [{ label: 'Name', value: 'Ada' }, { label: 'Plan', value: 'Pro' }],
        values: { name: 'Ada', 'custom:plan': 'Pro', phone: null },
      });
      const live = await call('POST', previewPath, { contact_id: 9, use_draft: false });
      expect((await live.json()).facts.map((f: { label: string }) => f.label)).toEqual(['Name', 'Email', 'City']);
    });

    it('preview answers 404 for a missing contact', async () => {
      withContact(async () => {
        throw new AppApiError('Not Found', 404);
      });
      const res = await call('POST', previewPath, { contact_id: 9, use_draft: true });
      expect(res.status).toBe(404);
      expect(await res.json()).toEqual({ error: "We couldn't find that contact." });
    });

    it('preview rejects a bad body and an account without a team', async () => {
      withContact(async () => CONTACT);
      expect((await call('POST', previewPath, { contact_id: 'x', use_draft: true })).status).toBe(422);
      expect((await call('POST', `/internal/accounts/999/train/customer_data/preview`, { contact_id: 9, use_draft: true })).status).toBe(404);
    });
  });

  describe('procedures', () => {
    const REFUND: Procedure = {
      id: 'refund-request',
      title: 'Refund request',
      when: 'A customer asks for a refund',
      steps: [
        { id: 's1', kind: 'tool', text: 'Find the charge', tool: 'stripe' },
        { id: 's2', kind: 'hand_off', text: 'Needs approval', team: 'BILLING' },
      ],
      enabled: true,
      inbox_ids: 'all',
    };
    const withTeams = (names: string[] | Error) => {
      app = internalApp(db, {
        appClientFor: () => ({ listTeams: async () => { if (names instanceof Error) throw names; return names.map((name, id) => ({ id, name })); } }) as unknown as AppClient,
      });
    };
    const saveProcedure = (procedure: Procedure) => call('PUT', `${base}/procedures`, { value: { items: [procedure] }, updated_at: null });

    it('GET lists the problems for each draft procedure, and only for procedures', async () => {
      withTeams(['billing']);
      await saveProcedure(REFUND);
      const body = await (await call('GET', `${base}/procedures`)).json();
      expect(body.problems).toEqual({ 'refund-request': [{ stepId: 's1', message: 'Connect Stripe to use this step.' }] });
      expect(await (await call('GET', basicsPath)).json()).not.toHaveProperty('problems');
    });

    it('publish refuses an enabled procedure with problems and publishes nothing', async () => {
      withTeams(['billing']);
      await call('PUT', basicsPath, { value: BASICS, updated_at: null });
      await saveProcedure(REFUND);
      const res = await call('POST', `${base}/publish`);
      expect(res.status).toBe(422);
      expect(await res.json()).toEqual({ error: 'Fix the problems in "Refund request" before you publish.', procedure_id: 'refund-request' });
      expect(await unpublishedSections(db, (await db.query('select id from agent.teams')).rows[0].id)).toEqual(expect.arrayContaining(['basics', 'procedures']));
    });

    it('publish lets a disabled procedure with problems through', async () => {
      withTeams(['billing']);
      await saveProcedure({ ...REFUND, enabled: false });
      expect((await call('POST', `${base}/publish`)).status).toBe(200);
    });

    it('publish fails visibly when the teams cannot be read', async () => {
      withTeams(new Error('app down'));
      await saveProcedure(REFUND);
      const res = await call('POST', `${base}/publish`);
      expect(res.status).toBe(503);
      expect((await res.json()).error).toBe("We couldn't check your procedures. Try again in a moment.");
      expect(await unpublishedSections(db, (await db.query('select id from agent.teams')).rows[0].id)).toContain('procedures');
    });
  });

  describe('policies and the new sections', () => {
    const put = async (section: string, value: unknown) =>
      expect((await call('PUT', `${base}/${section}`, { value, updated_at: null })).status).toBe(200);

    it('publishes a v2 policy and the new sections to the brain, enabled items only', async () => {
      await put('guidance', {
        items: [
          {
            id: 'g1', category: 'other', title: 'Refunds', text: 'Be kind', enabled: true,
            when: 'customer asks for a refund', weight: 'high', priority: 7, labels: ['billing'],
            links: [{ kind: 'needs', target: 'g2' }], observation_ids: ['o1'], saved_reply_ids: ['s1'],
          },
          { id: 'g2', category: 'other', title: 'Check order', text: 'Look up the order', enabled: true },
        ],
      });
      await put('observations', {
        items: [
          { id: 'o1', title: 'Angry', condition: 'customer is angry', enabled: true },
          { id: 'o2', title: 'Off', condition: 'x', enabled: false },
        ],
      });
      await put('saved_replies', {
        items: [
          { id: 's1', text: 'Sorry about that.', observation_ids: ['o1'], enabled: true },
          { id: 's2', text: 'Off', observation_ids: [], enabled: false },
        ],
      });
      await put('glossary', {
        items: [
          { id: 't1', term: 'MRR', meaning: 'Monthly revenue', synonyms: ['monthly recurring revenue'], enabled: true },
          { id: 't2', term: 'Off', meaning: 'x', synonyms: [], enabled: false },
        ],
      });

      // Before publish the live copy is still empty.
      expect((await trainForBrain(db, teamId, 'live')).glossary).toEqual([]);

      const res = await call('POST', `${base}/publish`);
      expect(res.status).toBe(200);
      expect((await res.json()).published).toEqual(expect.arrayContaining(['guidance', 'observations', 'saved_replies', 'glossary']));

      const train = await trainForBrain(db, teamId, 'live');
      expect(train.guidance).toHaveLength(2);
      expect(train.guidance[0]).toMatchObject({
        id: 'g1', when: 'customer asks for a refund', weight: 'high', priority: 7, labels: ['billing'],
        links: [{ kind: 'needs', target: 'g2' }], observation_ids: ['o1'], saved_reply_ids: ['s1'],
      });
      expect(train.guidance[1]).toMatchObject({ id: 'g2', when: '', weight: 'medium', priority: 0, labels: [], links: [] });
      expect(train.observations).toEqual([{ id: 'o1', title: 'Angry', condition: 'customer is angry' }]);
      expect(train.saved_replies).toEqual([{ id: 's1', text: 'Sorry about that.', observation_ids: ['o1'] }]);
      expect(train.glossary).toEqual([
        { id: 't1', term: 'MRR', meaning: 'Monthly revenue', synonyms: ['monthly recurring revenue'] },
      ]);
    });

    it('publishes a v1 guidance row stored before the change, with defaults filled in', async () => {
      await db.query(
        "insert into agent.train_sections (team_id, state, section, value) values ($1, 'draft', 'guidance', $2::jsonb)",
        [teamId, JSON.stringify({ items: [{ id: 'old', category: 'other', title: 'Old', text: 'Be polite', enabled: true }] })],
      );
      const res = await call('POST', `${base}/publish`);
      expect(res.status).toBe(200);
      const train = await trainForBrain(db, teamId, 'live');
      expect(train.guidance).toEqual([
        {
          id: 'old', category: 'other', title: 'Old', text: 'Be polite',
          when: '', weight: 'medium', priority: 0, labels: [], links: [], observation_ids: [], saved_reply_ids: [], raise_effort: false, review_tools: false,
        },
      ]);
    });

    it('refuses a needs loop and a template in a saved reply', async () => {
      const loop = await call('PUT', `${base}/guidance`, {
        updated_at: null,
        value: {
          items: [
            { id: 'a', category: 'other', title: 'A', text: 'a', enabled: true, links: [{ kind: 'needs', target: 'b' }] },
            { id: 'b', category: 'other', title: 'B', text: 'b', enabled: true, links: [{ kind: 'needs', target: 'a' }] },
          ],
        },
      });
      expect(loop.status).toBe(422);
      const jinja = await call('PUT', `${base}/saved_replies`, {
        updated_at: null,
        value: { items: [{ id: 's', text: 'Hi {{ name }}', observation_ids: [], enabled: true }] },
      });
      expect(jinja.status).toBe(422);
    });
  });

  describe('agent and tools publish path', () => {
    it('publishes agent, tools and the policy switches to the brain', async () => {
      const agent = { persona: 'Warm and brief.', company_summary: 'We sell tea.', effort: 'high', max_steps: 8, moderation: 'on', message_review: true, tool_review: true };
      const guidance = {
        items: [{ ...POLICY_DEFAULTS, id: 'g1', category: 'other', title: 'Refunds', text: 'Check refunds.', enabled: true, raise_effort: true, review_tools: true }],
      };
      for (const [section, value] of [['agent', agent], ['tools', { consequential: ['shopify_orders'] }], ['guidance', guidance]] as const) {
        expect((await call('PUT', `${base}/${section}`, { value, updated_at: null })).status).toBe(200);
      }
      const res = await call('POST', `${base}/publish`);
      expect(res.status).toBe(200);
      const train = await trainForBrain(db, teamId, 'live');
      expect(train.agent).toEqual(agent);
      expect(train.consequential_tools).toEqual(['shopify_orders']);
      expect(train.guidance[0]).toMatchObject({ raise_effort: true, review_tools: true });
    });

    it('a team with no agent or tools rows publishes and gets the defaults', async () => {
      await call('PUT', basicsPath, { value: BASICS, updated_at: null });
      expect((await call('POST', `${base}/publish`)).status).toBe(200);
      const train = await trainForBrain(db, teamId, 'live');
      expect(train.agent).toMatchObject({ effort: 'low', max_steps: 6, moderation: 'off', message_review: false, tool_review: false });
      expect(train.consequential_tools).toEqual(['propose_refund']);
    });
  });

  it('the old behavior route is gone', async () => {
    expect((await call('GET', `/internal/accounts/${ACCOUNT}/behavior`)).status).toBe(404);
  });
});
