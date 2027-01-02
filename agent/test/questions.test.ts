import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { BrainClient } from '../src/brain.js';
import type { Db } from '../src/db.js';
import { runQuestions } from '../src/jobs/questions.js';
import { evalCases, startReplay, type ReplayDeps } from '../src/jobs/replay.js';
import { failStuckTests } from '../src/jobs/stuck-sets.js';
import { addQuestion, MAX_QUESTIONS, startQuestionRun } from '../src/questions.js';
import { saveSection } from '../src/train/sections.js';
import { createTestTeam, ENCRYPTION_KEY, freshDb, internalApp, internalCall } from './helpers.js';

let db: Db;
let teamId: number;
const accountId = 1;

const RESULT = { reply: null, sources: [], check: null, handoff_note: null, tools: [], proposals: [], handoff: null, seconds: 1, cost_usd: '0', tokens: {} };
const brain = { runTurn: vi.fn(), grade: vi.fn() };
const deps = (): ReplayDeps => ({ db, encryptionKey: ENCRYPTION_KEY, appClientFor: () => ({}) as never, brain: brain as unknown as BrainClient });

beforeEach(async () => {
  db ??= await freshDb();
  await db.query('truncate agent.teams restart identity cascade');
  ({ teamId } = await createTestTeam(db));
  brain.runTurn.mockReset();
  brain.grade.mockReset();
});

afterAll(async () => {
  await db?.end();
});

const evalRun = async (id: number) => (await db.query('select * from agent.eval_runs where id = $1', [id])).rows[0];

describe('question sets', () => {
  it('a run answers each question with the draft and grades it', async () => {
    await addQuestion(db, teamId, { question: 'How long do refunds take?', expected: 'Five business days.' });
    await saveSection(db, teamId, 'basics', { name: 'Pip', tone: 'warm', length: 'short' }, null);
    brain.runTurn.mockResolvedValue({ ...RESULT, reply: 'About five business days.', cost_usd: '0.01' });
    brain.grade.mockResolvedValue({ verdict: 'same', reason: 'Matches', cost_usd: '0.0003' });
    const runId = (await startQuestionRun(db, teamId)) as number;
    await runQuestions(deps(), runId);
    expect(brain.runTurn.mock.calls[0]![0]).toMatchObject({
      preview: true,
      train: { name: 'Pip' },
      history: [{ role: 'customer', content: 'How long do refunds take?' }],
    });
    expect(brain.grade).toHaveBeenCalledWith({
      history: [{ role: 'customer', content: 'How long do refunds take?' }],
      candidate: 'About five business days.',
      reference: 'Five business days.',
      unsupported: null,
    });
    expect(await evalRun(runId)).toMatchObject({ kind: 'questions', status: 'done', cases: 1, passed: 1, cost_usd: '0.01030' });
    expect(await evalCases(db, teamId, runId)).toEqual([expect.objectContaining({ verdict: 'same', candidate: 'About five business days.', conversationId: null })]);
  });

  it('tells the grader what the fact check found', async () => {
    await addQuestion(db, teamId, { question: 'Q', expected: 'A' });
    brain.runTurn.mockResolvedValue({ ...RESULT, reply: 'x', check: { passed: false, unsupported: ['Free for life'] } });
    brain.grade.mockResolvedValue({ verdict: 'wrong', reason: 'no', cost_usd: '0' });
    await runQuestions(deps(), (await startQuestionRun(db, teamId)) as number);
    expect(brain.grade.mock.calls[0]![0]).toMatchObject({ unsupported: ['Free for life'] });
  });

  it('counts wrong answers as not passed', async () => {
    await addQuestion(db, teamId, { question: 'Q1', expected: 'A1' });
    await addQuestion(db, teamId, { question: 'Q2', expected: 'A2' });
    brain.runTurn.mockResolvedValue({ ...RESULT, reply: 'x' });
    brain.grade.mockResolvedValueOnce({ verdict: 'fine', reason: 'ok', cost_usd: '0' }).mockResolvedValueOnce({ verdict: 'wrong', reason: 'no', cost_usd: '0' });
    const runId = (await startQuestionRun(db, teamId)) as number;
    await runQuestions(deps(), runId);
    expect(await evalRun(runId)).toMatchObject({ status: 'done', cases: 2, passed: 1 });
  });

  it('a run stops at the monthly limit', async () => {
    await addQuestion(db, teamId, { question: 'Q', expected: 'A' });
    await db.query('update agent.teams set monthly_cap_usd = 0 where id = $1', [teamId]);
    const runId = (await startQuestionRun(db, teamId)) as number;
    await runQuestions(deps(), runId);
    expect(brain.runTurn).not.toHaveBeenCalled();
    expect(await evalRun(runId)).toMatchObject({ status: 'failed', error: "Magpie reached this month's spending limit." });
  });

  it('the 51st question answers full', async () => {
    for (let i = 0; i < MAX_QUESTIONS; i += 1) expect(await addQuestion(db, teamId, { question: `Q${i}`, expected: 'A' })).not.toBe('full');
    expect(await addQuestion(db, teamId, { question: 'one more', expected: 'A' })).toBe('full');
  });

  it('starting with no questions answers empty, and a second start answers running', async () => {
    expect(await startQuestionRun(db, teamId)).toBe('empty');
    await addQuestion(db, teamId, { question: 'Q', expected: 'A' });
    expect(typeof (await startQuestionRun(db, teamId))).toBe('number');
    expect(await startQuestionRun(db, teamId)).toBe('running');
  });

  it('a running replay test blocks a question run', async () => {
    await addQuestion(db, teamId, { question: 'Q', expected: 'A' });
    await startReplay(db, teamId);
    expect(await startQuestionRun(db, teamId)).toBe('running');
  });

  it('a run cut off by a restart is ended, so the team can start another', async () => {
    await addQuestion(db, teamId, { question: 'Q', expected: 'A' });
    const id = (await startQuestionRun(db, teamId)) as number;
    expect(await failStuckTests(db)).toBe(0);
    await db.query("update agent.eval_runs set started_at = now() - interval '31 minutes'");
    expect(await failStuckTests(db)).toBe(1);
    expect(await evalRun(id)).toMatchObject({ status: 'failed', error: 'The test was cut off. Run it again.' });
    expect(typeof (await startQuestionRun(db, teamId))).toBe('number');
  });
});

describe('question routes', () => {
  const base = () => `/internal/accounts/${accountId}`;
  const call = (path: string, method: string, body?: unknown, enqueued: number[] = []) =>
    internalApp(db, { enqueueQuestions: async id => void enqueued.push(id) }).request(`${base()}${path}`, internalCall(method, body));

  it('adds, lists and deletes questions', async () => {
    const created = await call('/questions', 'POST', { question: ' Q? ', expected: ' A. ' });
    expect(created.status).toBe(201);
    const question = await created.json();
    expect(question).toMatchObject({ question: 'Q?', expected: 'A.' });
    const listed = await (await call('/questions', 'GET')).json();
    expect(listed.questions).toEqual([expect.objectContaining({ id: question.id, question: 'Q?', expected: 'A.', created_at: expect.any(String) })]);
    expect((await call(`/questions/${question.id}`, 'DELETE')).status).toBe(204);
    expect((await call(`/questions/${question.id}`, 'DELETE')).status).toBe(404);
  });

  it('answers 422 for blank or long text and 409 when full', async () => {
    const blank = await call('/questions', 'POST', { question: ' ', expected: 'A' });
    expect(blank.status).toBe(422);
    expect((await blank.json()).error).toBe('Write a question and what a good answer says.');
    expect((await call('/questions', 'POST', { question: 'x'.repeat(501), expected: 'A' })).status).toBe(422);
    const long = await call('/questions', 'POST', { question: 'Q', expected: 'x'.repeat(1001) });
    expect(long.status).toBe(422);
    expect((await long.json()).error).toBe('Good answers can be 1,000 characters at most.');
    for (let i = 0; i < MAX_QUESTIONS; i += 1) await addQuestion(db, teamId, { question: `Q${i}`, expected: 'A' });
    const full = await call('/questions', 'POST', { question: 'Q', expected: 'A' });
    expect(full.status).toBe(409);
    expect((await full.json()).error).toBe('You can keep 50 questions. Delete one to add another.');
  });

  it('POST /questions/run answers 422 with none, 202 and enqueues, then 409 while running', async () => {
    const enqueued: number[] = [];
    const none = await call('/questions/run', 'POST', undefined, enqueued);
    expect(none.status).toBe(422);
    expect((await none.json()).error).toBe('Add a question first.');
    await addQuestion(db, teamId, { question: 'Q', expected: 'A' });
    const started = await call('/questions/run', 'POST', undefined, enqueued);
    expect(started.status).toBe(202);
    const { id } = await started.json();
    expect(enqueued).toEqual([id]);
    const again = await call('/questions/run', 'POST', undefined, enqueued);
    expect(again.status).toBe(409);
    expect((await again.json()).error).toBe('A test is already running.');
  });

  it('GET /tests lists both kinds with their kind', async () => {
    await startReplay(db, teamId);
    await db.query("update agent.eval_runs set status = 'done'");
    await addQuestion(db, teamId, { question: 'Q', expected: 'A' });
    await startQuestionRun(db, teamId);
    const { tests } = await (await call('/tests', 'GET')).json();
    expect(tests.map((test: { kind: string }) => test.kind)).toEqual(['questions', 'replay']);
  });
});
