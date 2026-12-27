import { Hono, type Context } from 'hono';
import { z } from 'zod';
import { listPortals } from '../content.js';
import { aiUsage, limitMessage, reserveAiRequest } from '../drafting/limits.js';
import { MAX_CONVERSATIONS, PastConversationBody } from '../drafting/routes.js';
import type { InternalDeps } from '../internal.js';
import { addQuestion, QUESTIONS_FULL } from '../questions.js';
import { getAccountState } from '../repo.js';
import { listSources } from '../sources.js';
import { answerQuestion, failRun, latestRun, listAnswers, MAX_ANSWER, skipQuestion, startRun, type Answer } from './store.js';

// The Answers page: what's covered, what the team is asked about, and a new search.

const RUNNING = "Magpie is still looking. It'll be ready in a few minutes.";
const READING = "Magpie is still reading your content. Try again once it's ready.";
const EMPTY = 'Add a website, a file or a help center first, or let Magpie read past conversations.';
const NOT_READY = 'Magpie is not set up on this server.';
const GONE = "That question isn't there anymore.";
const TESTS_FULL = `The answer is saved. ${QUESTIONS_FULL.replace('questions', 'test questions')}`;
const FULL = 'Your content already has 200 snippets. Delete one to add this answer.';

const Id = z.coerce.number().int().positive();
const RunBody = z.object({ conversations: z.array(PastConversationBody).max(MAX_CONVERSATIONS).default([]) });
const AnswerBody = z.object({
  answer: z.string().trim().min(1, 'Add an answer.').max(MAX_ANSWER, `Keep the answer under ${MAX_ANSWER.toLocaleString('en')} characters.`),
  // Also keep it as a test question, so the same mistake shows up in the next test.
  test: z.boolean().default(false),
});

const answerJson = ({ sources, ...answer }: Answer) => ({ ...answer, sources: sources.map(({ title, url }) => ({ title, url })) });

export function answerRoutes(deps: InternalDeps): Hono {
  const { db } = deps;
  const app = new Hono();

  async function teamFor(c: Context): Promise<number | null> {
    const accountId = Id.safeParse(c.req.param('accountId'));
    return accountId.success ? ((await getAccountState(db, accountId.data))?.teamId ?? null) : null;
  }
  async function show(c: Context, teamId: number, status: 200 | 202 = 200, notice?: string) {
    const [run, answers] = await Promise.all([latestRun(db, teamId), listAnswers(db, teamId)]);
    return c.json({ run: run && { status: run.status, error: run.error, created_at: run.createdAt.toISOString() }, answers: answers.map(answerJson), notice }, status);
  }

  // Returns true when there was no room for it.
  async function keepAsTest(teamId: number, answerId: number, expected: string): Promise<boolean> {
    const answer = (await listAnswers(db, teamId)).find(item => item.id === answerId);
    return answer !== undefined && (await addQuestion(db, teamId, { question: answer.question, expected })) === 'full';
  }

  app.get('/', async c => {
    const teamId = await teamFor(c);
    return teamId === null ? c.json({ run: null, answers: [] }) : show(c, teamId);
  });

  app.post('/runs', async c => {
    const teamId = await teamFor(c);
    if (teamId === null) return c.json({ error: 'not found' }, 404);
    const body = RunBody.safeParse(await c.req.json().catch(() => null));
    if (!body.success) return c.json({ error: 'invalid request', issues: body.error.issues }, 422);
    if (!deps.enqueueAnswers) return c.json({ error: NOT_READY }, 503);
    if ((await latestRun(db, teamId))?.status === 'working') return c.json({ error: RUNNING }, 409);
    const sources = await listSources(db, teamId);
    if (sources.some(source => source.status === 'reading')) return c.json({ error: READING }, 409);
    const readable = sources.some(source => source.pages > 0 && source.useForMagpie);
    const helpCenter = (await listPortals(db, teamId)).some(portal => portal.useForMagpie && portal.articles > 0);
    if (!readable && !helpCenter && body.data.conversations.length === 0) return c.json({ error: EMPTY }, 422);

    const usageId = await reserveAiRequest(db, teamId, 'answers');
    if (typeof usageId === 'string') return c.json({ error: limitMessage(usageId, 'answers', (await aiUsage(db, teamId)).resets_on) }, 429);
    const giveBack = () => db.query('delete from agent.usage where id = $1', [usageId]);
    const runId = await startRun(db, teamId, { usageId, input: body.data });
    if (runId === null) {
      await giveBack();
      return c.json({ error: RUNNING }, 409);
    }
    try {
      await deps.enqueueAnswers(runId);
    } catch (error) {
      await giveBack();
      await failRun(db, runId, NOT_READY);
      throw error;
    }
    return show(c, teamId, 202);
  });

  app.post('/:id/answer', async c => {
    const teamId = await teamFor(c);
    const id = Id.safeParse(c.req.param('id'));
    if (teamId === null || !id.success) return c.json({ error: GONE }, 404);
    const body = AnswerBody.safeParse(await c.req.json().catch(() => null));
    if (!body.success) return c.json({ error: body.error.issues[0]!.message }, 422);
    const saved = await answerQuestion(db, teamId, id.data, { text: body.data.answer });
    if (saved === 'gone') return c.json({ error: GONE }, 404);
    if (saved === 'full') return c.json({ error: FULL }, 409);
    const testsFull = body.data.test && (await keepAsTest(teamId, id.data, body.data.answer));
    // Chat reads it from the content, phone agents from their next update. Both take a moment.
    await deps.enqueueSync(teamId);
    await deps.refreshVoice?.(teamId);
    return show(c, teamId, 200, testsFull ? TESTS_FULL : undefined);
  });

  app.post('/:id/skip', async c => {
    const teamId = await teamFor(c);
    const id = Id.safeParse(c.req.param('id'));
    if (teamId === null || !id.success || !(await skipQuestion(db, teamId, id.data))) return c.json({ error: GONE }, 404);
    return show(c, teamId);
  });

  return app;
}
