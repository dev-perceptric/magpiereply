import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { listAnswers, MAX_ASKS, saveRun, sharedAnswers, startRun } from '../src/answers/store.js';
import { createBrainClient, type BrainAnswer, type BrainAnswersRequest, type BrainArticle, type BrainClient } from '../src/brain.js';
import type { AppClient } from '../src/chatwoot.js';
import { addSnippet, setSourceUse, updateSnippet } from '../src/content.js';
import type { Db } from '../src/db.js';
import { ANSWER_SEARCHES_PER_MONTH } from '../src/drafting/limits.js';
import { ANSWERS_FAILED, failStuckRuns, recheckAnswers, runAnswers } from '../src/jobs/answers.js';
import { syncKnowledge } from '../src/jobs/sync-knowledge.js';
import { addWebsite, removeSource, saveRead } from '../src/sources.js';
import { monthSpend } from '../src/trust.js';
import { createTestTeam, ENCRYPTION_KEY, freshDb, internalApp, internalCall, startStubBrain } from './helpers.js';

let db: Db;
let teamId: number;
const ACCOUNT_ID = 4;
const CONVERSATIONS = [{ id: 7, messages: [{ role: 'customer' as const, content: 'Do you ship to Canada?' }] }];
const enqueueAnswers = vi.fn(async (_runId: number) => undefined);
const enqueueSync = vi.fn(async (_teamId: number) => undefined);
const refreshVoice = vi.fn(async (_teamId: number) => undefined);
const recheck = vi.fn(async (_teamId: number) => undefined);

async function call(method: string, path = '', body?: unknown, accountId = ACCOUNT_ID) {
  const response = await internalApp(db, { enqueueAnswers, enqueueSync, refreshVoice }).request(`/internal/accounts/${accountId}/answers${path}`, internalCall(method, body));
  return { status: response.status, body: (await response.json()) as any };
}

const row = (question: string, change: Partial<BrainAnswer> = {}): BrainAnswer => ({
  question,
  topic: 'Topic',
  kind: 'missing',
  answer: '',
  asked: 0,
  money: false,
  sources: [],
  options: [],
  ...change,
});
const found = (question: string, answer: string, passage: string, change: Partial<BrainAnswer> = {}) =>
  row(question, { kind: 'found', answer, sources: [{ title: 'Returns', url: 'https://acme.test/returns', passage }], ...change });

// A brain that answers each request in turn, and keeps what it was asked and what content it got.
function stubBrain(...results: Array<BrainAnswer[] | Error>) {
  const asked: BrainAnswersRequest[] = [];
  const synced: BrainArticle[][] = [];
  const brain = {
    putKnowledge: async (_team: string, articles: BrainArticle[]) => (synced.push(articles), { articles: 0, pieces: 0 }),
    answers: async (request: BrainAnswersRequest) => {
      asked.push(request);
      const result = results.shift()!;
      if (result instanceof Error) throw result;
      return { questions: result, cost_usd: '0.25' };
    },
  } as unknown as BrainClient;
  return { brain, asked, synced };
}

const deps = (brain: BrainClient) => ({
  db,
  encryptionKey: ENCRYPTION_KEY,
  appClientFor: () => ({ listPortals: async () => [], listPublishedArticles: async () => [] }) as unknown as AppClient,
  brain,
  publicAppUrl: 'https://app.test',
  recheckAnswers: recheck,
  refreshVoice,
});

async function search(...results: Array<BrainAnswer[] | Error>) {
  const started = await call('POST', '/runs', { conversations: CONVERSATIONS });
  expect(started.status).toBe(202);
  const stub = stubBrain(...results);
  await runAnswers(deps(stub.brain), enqueueAnswers.mock.lastCall![0]);
  return stub;
}
const byQuestion = async (question: string) => (await listAnswers(db, teamId)).find(answer => answer.question === question)!;

beforeEach(async () => {
  db ??= await freshDb();
  await db.query('truncate agent.teams restart identity cascade');
  ({ teamId } = await createTestTeam(db, { accountId: ACCOUNT_ID }));
  vi.clearAllMocks();
});
afterAll(async () => {
  await db?.end();
});

describe('a search', () => {
  it('saves what it found and records the cost', async () => {
    const { asked } = await search([found('Return window?', '30 days.', 'Return within 30 days.'), row('Where is my order?', { kind: 'live' })]);
    expect(asked).toEqual([{ team_id: String(teamId), conversations: CONVERSATIONS, settled: [] }]);
    const { body } = await call('GET');
    expect(body.run).toMatchObject({ status: 'ready', error: null });
    expect(body.answers).toEqual([
      expect.objectContaining({ question: 'Return window?', kind: 'found', answer: '30 days.', sources: [{ title: 'Returns', url: 'https://acme.test/returns' }] }),
      expect.objectContaining({ question: 'Where is my order?', kind: 'live', ask: false }),
    ]);
    expect(await monthSpend(db, teamId)).toBeCloseTo(0.25);
    const spend = await internalApp(db).request(`/internal/accounts/${ACCOUNT_ID}/spend`, internalCall('GET'));
    expect(((await spend.json()) as any).month.drafting_usd).toBe('0.25000');
    expect((await db.query('select input from agent.answer_runs')).rows).toEqual([{ input: null }]);
    expect(refreshVoice).toHaveBeenCalledWith(teamId);
  });

  it('asks about a few open questions, money first and then the most asked', async () => {
    const open = Array.from({ length: MAX_ASKS + 2 }, (_, n) => row(`Q${n}`, { asked: n }));
    await search([...open, row('Refund fee?', { money: true }), found('Known?', 'Yes.', 'Yes.', { asked: 90 })]);
    const asked = (await listAnswers(db, teamId)).filter(answer => answer.ask).map(answer => answer.question);
    expect(asked).toEqual(['Refund fee?', 'Q6', 'Q5', 'Q4', 'Q3']);
    const overview = await internalApp(db).request(`/internal/accounts/${ACCOUNT_ID}/overview`, internalCall('GET'));
    const { needs } = (await overview.json()) as { needs: unknown[] };
    expect(needs).toHaveLength(MAX_ASKS);
    expect(needs[0]).toEqual({ kind: 'question_open', title: 'Refund fee?', detail: 'Topic', link: 'answers' });
  });

  it('keeps what a person answered or skipped, and looks again at what was skipped', async () => {
    await search([row('Ship to Canada?'), row('Gift cards?'), row('Parking?'), row('Old one?')]);
    await call('POST', `/${(await byQuestion('Ship to Canada?')).id}/answer`, { answer: 'Yes, for $15.' });
    for (const question of ['Gift cards?', 'Parking?']) expect((await call('POST', `/${(await byQuestion(question)).id}/skip`)).status).toBe(200);
    const { asked } = await search([row('ship to canada?'), row('New one?')], [found('Gift cards?', 'We sell them.', 'We sell gift cards.'), row('Parking?')]);
    expect(asked[0]!.settled).toEqual(['Ship to Canada?', 'Gift cards?', 'Parking?']);
    expect(asked[1]).toEqual({ team_id: String(teamId), conversations: [], settled: [], recheck: [{ question: 'Gift cards?', topic: 'Topic' }, { question: 'Parking?', topic: 'Topic' }] });
    expect((await listAnswers(db, teamId)).map(answer => [answer.question, answer.kind])).toEqual([
      ['Ship to Canada?', 'answered'],
      ['Gift cards?', 'found'],
      ['Parking?', 'skipped'],
      ['New one?', 'missing'],
    ]);
    expect(await monthSpend(db, teamId)).toBeCloseTo(0.75);
  });

  it('fails without losing the answers from before', async () => {
    await search([found('Return window?', '30 days.', 'x')]);
    await search(new Error('down'));
    const { body } = await call('GET');
    expect(body.run).toMatchObject({ status: 'failed', error: ANSWERS_FAILED });
    expect(body.answers).toHaveLength(1);
  });

  it('refuses a second one while one works, even from two tabs at once', async () => {
    const both = await Promise.all([call('POST', '/runs', { conversations: CONVERSATIONS }), call('POST', '/runs', { conversations: CONVERSATIONS })]);
    expect(both.map(answer => answer.status).sort()).toEqual([202, 409]);
    expect((await call('POST', '/runs', { conversations: CONVERSATIONS })).status).toBe(409);
    expect((await db.query('select 1 from agent.usage')).rowCount).toBe(1);
  });

  it('needs something to read, and waits for a website that is still being read', async () => {
    const empty = await call('POST', '/runs', {});
    expect([empty.status, empty.body.error]).toEqual([422, 'Add a website, a file or a help center first, or let Magpie read past conversations.']);
    await addWebsite(db, teamId, 'https://acme.test/');
    expect((await call('POST', '/runs', { conversations: CONVERSATIONS })).body.error).toBe("Magpie is still reading your content. Try again once it's ready.");
    expect(enqueueAnswers).not.toHaveBeenCalled();
  });

  it('stops at the monthly limit', async () => {
    for (let n = 0; n < ANSWER_SEARCHES_PER_MONTH; n += 1) await search([]);
    const refused = await call('POST', '/runs', { conversations: CONVERSATIONS });
    expect([refused.status, refused.body.error]).toEqual([429, expect.stringContaining("You've used this month's 5 answer searches.")]);
  });

  it('gives the place back when the job never got in line', async () => {
    enqueueAnswers.mockRejectedValueOnce(new Error('queue down'));
    const response = await internalApp(db, { enqueueAnswers }).request(`/internal/accounts/${ACCOUNT_ID}/answers/runs`, internalCall('POST', { conversations: CONVERSATIONS }));
    expect(response.status).toBe(500);
    expect((await db.query('select 1 from agent.usage')).rowCount).toBe(0);
    expect((await call('GET')).body.run.status).toBe('failed');
  });

  it('ends one whose job never came back', async () => {
    await startRun(db, teamId, { usageId: 1, input: {} });
    expect(await failStuckRuns(db)).toBe(0);
    await db.query("update agent.answer_runs set created_at = now() - interval '20 minutes'");
    expect(await failStuckRuns(db)).toBe(1);
  });
});

describe('a person', () => {
  const save = async (rows: BrainAnswer[]) => saveRun(db, teamId, (await startRun(db, teamId, { usageId: 1, input: {} }))!, rows);

  it('answers a question once, for chat and for calls', async () => {
    await save([row('Ship to Canada?')]);
    const { id } = await byQuestion('Ship to Canada?');
    const both = await Promise.all([call('POST', `/${id}/answer`, { answer: ' Yes. ' }), call('POST', `/${id}/answer`, { answer: 'Yes.' })]);
    expect(both.map(answer => answer.status)).toEqual([200, 200]);
    const snippets = await db.query("select s.title, d.body from agent.knowledge_sources s join agent.knowledge_documents d on d.source_id = s.id where s.kind = 'snippet'");
    expect(snippets.rows).toEqual([{ title: 'Ship to Canada?', body: 'Yes.' }]);
    expect(await sharedAnswers(db, teamId)).toEqual([{ title: 'Ship to Canada?', body: 'Yes.' }]);
    expect(enqueueSync).toHaveBeenCalledWith(teamId);
    expect(refreshVoice).toHaveBeenCalledWith(teamId);
  });

  it('puts a wrong answer right', async () => {
    await save([found('Return window?', '30 days.', 'x')]);
    await call('POST', `/${(await byQuestion('Return window?')).id}/answer`, { answer: '45 days.' });
    expect(await byQuestion('Return window?')).toMatchObject({ kind: 'answered', answer: '45 days.', sources: [] });
  });

  it('changes, switches off and deletes an answer in Content', async () => {
    await save([row('Ship to Canada?')]);
    await call('POST', `/${(await byQuestion('Ship to Canada?')).id}/answer`, { answer: 'Yes.' });
    const snippetId = Number((await db.query('select snippet_id from agent.answers')).rows[0].snippet_id);
    await updateSnippet(db, teamId, snippetId, { title: 'Ship to Canada?', body: 'Not yet.' });
    expect((await byQuestion('Ship to Canada?')).answer).toBe('Not yet.');
    await setSourceUse(db, teamId, snippetId, false);
    expect(await sharedAnswers(db, teamId)).toEqual([]);
    await removeSource(db, teamId, snippetId);
    expect(await listAnswers(db, teamId)).toEqual([]);
  });

  it('hears why an answer was refused', async () => {
    await save([row('Ship to Canada?')]);
    const { id } = await byQuestion('Ship to Canada?');
    expect((await call('POST', `/${id}/answer`, { answer: '  ' })).body.error).toBe('Add an answer.');
    expect((await call('POST', `/${id}/answer`, { answer: 'x'.repeat(1001) })).status).toBe(422);
    for (let n = 0; n < 200; n += 1) await addSnippet(db, teamId, { title: `S${n}`, body: 'x' });
    expect((await call('POST', `/${id}/answer`, { answer: 'Yes.' })).status).toBe(409);
    expect((await byQuestion('Ship to Canada?')).kind).toBe('missing');
  });

  it("can't touch another team's questions", async () => {
    await save([row('Ship to Canada?')]);
    const { id } = await byQuestion('Ship to Canada?');
    await createTestTeam(db, { accountId: 5, inboxId: 9 });
    expect((await call('POST', `/${id}/answer`, { answer: 'Yes.' }, 5)).status).toBe(404);
    expect((await call('POST', `/${id}/skip`, undefined, 5)).status).toBe(404);
    expect((await call('GET', '', undefined, 5)).body.answers).toEqual([]);
  });

  it('skips open questions only', async () => {
    await save([found('Return window?', '30 days.', 'x')]);
    expect((await call('POST', `/${(await byQuestion('Return window?')).id}/skip`)).status).toBe(404);
  });
});

describe('when a page changes', () => {
  async function readPage(body: string) {
    const source = (await db.query('select id from agent.knowledge_sources')).rows[0]?.id ?? ((await addWebsite(db, teamId, 'https://acme.test/')) as { id: number }).id;
    await saveRead(db, Number(source), [{ url: 'https://acme.test/returns', title: 'Returns', body }]);
  }

  it('checks only the answers the page no longer backs', async () => {
    await readPage('Return within 30 days.\n\nShipping is free.');
    await search([found('Return window?', '30 days.', 'Return within 30 days.'), found('Shipping price?', 'Free.', 'Shipping is free.')]);
    recheck.mockClear();
    // Chat can be off while calls are on, and the phone agents still need today's answers.
    await db.query("update agent.teams set mode = 'off'");
    await readPage('Our new design!\n\nReturn within 45 days.\n\nShipping   is\nfree.');
    const { brain, asked } = stubBrain([row('Return window?', { kind: 'conflict', options: [{ answer: '45 days', title: 'Returns', url: null, conversation_id: null }] })]);
    await syncKnowledge(deps(brain), teamId);
    expect(recheck).toHaveBeenCalledWith(teamId);
    await recheckAnswers(deps(brain), teamId);
    expect(asked[0]!.recheck).toEqual([{ question: 'Return window?', topic: 'Topic' }]);
    expect(await byQuestion('Return window?')).toMatchObject({ kind: 'conflict', ask: true });
    expect((await byQuestion('Shipping price?')).kind).toBe('found');
    expect(await monthSpend(db, teamId)).toBeCloseTo(0.5);
  });

  it('costs nothing when nothing went stale, or past the spending limit', async () => {
    await readPage('Return within 30 days.');
    await search([found('Return window?', '30 days.', 'Return within 30 days.')]);
    recheck.mockClear();
    const { brain, asked } = stubBrain();
    await readPage('Return within 30 days. Thanks!');
    await syncKnowledge(deps(brain), teamId);
    expect(recheck).not.toHaveBeenCalled();
    await recheckAnswers(deps(brain), teamId);
    await db.query('update agent.answers set stale = true');
    await db.query('update agent.teams set monthly_cap_usd = 0.1');
    await recheckAnswers(deps(brain), teamId);
    expect(asked).toEqual([]);
  });
});

it('reaches the brain over HTTP', async () => {
  const stub = await startStubBrain({ '/magpie/answers': { questions: [], usage: [], cost_usd: '0.1' } });
  const brain = createBrainClient(stub.url, 'brain-key');
  expect(await brain.answers({ team_id: '1', conversations: [], settled: [] })).toMatchObject({ questions: [], cost_usd: '0.1' });
  expect(stub.requests[0]).toMatchObject({ method: 'POST', path: '/magpie/answers', authorization: 'Bearer brain-key' });
  await stub.stop();
});
