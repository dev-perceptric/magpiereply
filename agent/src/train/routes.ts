import { Hono } from 'hono';
import { z } from 'zod';
import { AppApiError, type AppConversation } from '../chatwoot.js';
import { decrypt } from '../crypto.js';
import type { InternalDeps } from '../internal.js';
import { findTeam, getAccountState } from '../repo.js';
import { IMPORT_PROVIDER, importAppName, listConnections } from '../apps.js';
import {
  addSnippet,
  answerIdOf,
  dismissGap,
  finishGap,
  gapsIn,
  listPortals,
  MAX_SNIPPET_BODY,
  MAX_SNIPPET_TITLE,
  MAX_SNIPPETS,
  reportWrong,
  setPortalUse,
  setSourceUse,
  suggestAnswer,
  updateSnippet,
  type Portal,
} from '../content.js';
import { answerQuestion, MAX_ANSWER } from '../answers/store.js';
import { addQuestion, listQuestions, MAX_EXPECTED, MAX_QUESTION, QUESTIONS_FULL, removeQuestion, startQuestionRun, type TestQuestion } from '../questions.js';
import { isImportKind, type KnowledgeSource } from '../sources.js';
import { CUSTOMER_FIELDS, customerFacts, customerReads, companyOf, fieldDetailsOf } from './customer-data.js';
import { checkProcedure, type ProcedureProblem } from './procedures.js';
import { parseSection } from './schemas.js';
import { listReleases, publishTrain, rollbackTo, type Release } from './releases.js';
import { saveSection, sectionPair, unpublishedSections, type SectionRow } from './sections.js';
import { SECTIONS, type Procedure, type SectionName } from './types.js';

const PublishBody = z.object({ note: z.string().max(300).default(''), by: z.string().max(100).nullable().default(null) });
const RollbackBody = z.object({ by: z.string().max(100).nullable().default(null) });

function releaseJson(release: Release) {
  return {
    number: release.number,
    note: release.note,
    sections: release.sections,
    by: release.by,
    rolled_back_from: release.rolledBackFrom,
    created_at: release.createdAt,
  };
}

// A body is optional on these POSTs: no body means all defaults, but a body that isn't JSON is invalid.
async function readOptionalJson(c: { req: { text: () => Promise<string> } }): Promise<unknown> {
  const text = await c.req.text();
  if (!text.trim()) return {};
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

const CANNOT_CHECK = "We couldn't check your procedures. Try again in a moment.";
export const STALE_MESSAGE = 'Someone else changed this. Reload to see their changes.';

// What a row is called: a help center's address, an import's app, a website's address, a snippet's title, a file's name.
function sourceName(source: KnowledgeSource): string | null {
  if (source.kind === 'zendesk') return source.url;
  if (isImportKind(source.kind)) return importAppName(source.kind);
  if (source.kind === 'website') return source.url;
  return source.kind === 'snippet' ? source.title : source.fileName;
}

export function sourceJson(source: KnowledgeSource) {
  return {
    id: source.id,
    kind: source.kind,
    name: sourceName(source),
    provider: isImportKind(source.kind) && source.kind !== 'zendesk' ? IMPORT_PROVIDER[source.kind] : null,
    found: source.found,
    settings: source.settings,
    title: source.title,
    use_for_magpie: source.useForMagpie,
    status: source.status,
    error: source.error,
    pages: source.pages,
    read_at: source.readAt,
  };
}

export const portalJson = (portal: Portal) => ({ slug: portal.slug, name: portal.name, articles: portal.articles, use_for_magpie: portal.useForMagpie });

const AccountId = z.coerce.number().int().positive();
const SaveBody = z.object({ value: z.unknown().refine(value => value !== undefined), updated_at: z.string().nullable() });

const PreviewBody = z.object({ contact_id: z.number().int().positive(), use_draft: z.boolean() });
const NO_CONTACT = "We couldn't find that contact.";
const NO_CONVERSATION: AppConversation = { id: 0, meta: {} };

const isSection = (name: string): name is SectionName => (SECTIONS as readonly string[]).includes(name);
const rowJson = (row: SectionRow<SectionName>) => ({ value: row.value, updated_at: row.updatedAt });

// Mounted at /internal/accounts/:accountId/train, behind the internal key.
export function trainRoutes(deps: InternalDeps): Hono {
  const train = new Hono();

  // The team behind :accountId, or the answer to give when there is none.
  async function teamIdFor(accountParam: string): Promise<number | 'invalid' | 'missing'> {
    const accountId = AccountId.safeParse(accountParam);
    if (!accountId.success) return 'invalid';
    const state = await getAccountState(deps.db, accountId.data);
    return state ? state.teamId : 'missing';
  }

  async function pairJson(teamId: number, section: SectionName) {
    const pair = await sectionPair(deps.db, teamId, section);
    return { draft: rowJson(pair.draft), live: rowJson(pair.live), unpublished: pair.unpublished };
  }

  // What each procedure's steps get wrong, by procedure id. Null when the app can't be asked for the teams.
  async function procedureProblems(teamId: number, items: Procedure[]): Promise<Record<string, ProcedureProblem[]> | null> {
    if (items.length === 0) return {};
    const team = await findTeam(deps.db, teamId);
    if (!deps.appClientFor || !team) return null;
    let teams: string[];
    try {
      teams = (await deps.appClientFor(decrypt(team.botTokenEnc, deps.encryptionKey)).listTeams(team.accountId)).map(item => item.name);
    } catch {
      return null;
    }
    const connections = deps.apps ? await listConnections({ db: deps.db, encryptionKey: deps.encryptionKey, ...deps.apps }, teamId) : [];
    const providers = connections.filter(connection => connection.status === 'connected').map(connection => connection.provider);
    return Object.fromEntries(items.map(item => [item.id, checkProcedure(item, { providers, teams })]));
  }

  train.get('/', async c => {
    const teamId = await teamIdFor(c.req.param('accountId') ?? '');
    if (teamId === 'invalid') return c.json({ error: 'invalid account' }, 422);
    if (teamId === 'missing') return c.json({ error: 'not found' }, 404);
    return c.json({ unpublished: await unpublishedSections(deps.db, teamId) });
  });

  train.post('/publish', async c => {
    const teamId = await teamIdFor(c.req.param('accountId') ?? '');
    if (teamId === 'invalid') return c.json({ error: 'invalid account' }, 422);
    if (teamId === 'missing') return c.json({ error: 'not found' }, 404);
    const { draft } = await sectionPair(deps.db, teamId, 'procedures');
    const enabled = draft.value.items.filter(item => item.enabled);
    const problems = await procedureProblems(teamId, enabled);
    if (!problems) return c.json({ error: CANNOT_CHECK }, 503);
    const broken = enabled.find(item => (problems[item.id] ?? []).length > 0);
    if (broken) return c.json({ error: `Fix the problems in "${broken.title}" before you publish.`, procedure_id: broken.id }, 422);
    const body = PublishBody.safeParse(await readOptionalJson(c));
    if (!body.success) return c.json({ error: 'invalid request' }, 422);
    const { sections, release } = await publishTrain(deps.db, teamId, body.data);
    return c.json({ published: sections, unpublished: [], release: release && releaseJson(release) });
  });

  train.get('/releases', async c => {
    const teamId = await teamIdFor(c.req.param('accountId') ?? '');
    if (teamId === 'invalid') return c.json({ error: 'invalid account' }, 422);
    if (teamId === 'missing') return c.json({ error: 'not found' }, 404);
    const releases = await listReleases(deps.db, teamId);
    return c.json({ releases: releases.map(releaseJson), live: releases[0]?.number ?? null });
  });

  train.post('/releases/:number/rollback', async c => {
    const teamId = await teamIdFor(c.req.param('accountId') ?? '');
    if (teamId === 'invalid') return c.json({ error: 'invalid account' }, 422);
    if (teamId === 'missing') return c.json({ error: 'not found' }, 404);
    const number = z.coerce.number().int().positive().safeParse(c.req.param('number'));
    const body = RollbackBody.safeParse(await readOptionalJson(c));
    if (!number.success || !body.success) return c.json({ error: 'invalid request' }, 422);
    const release = await rollbackTo(deps.db, teamId, number.data, body.data.by);
    if (release === 'missing') return c.json({ error: "That version doesn't exist." }, 404);
    return c.json({ release: releaseJson(release) });
  });

  // What Magpie would read about a contact, with the draft or the live customer data. Conversation-only fields show as missing.
  train.post('/customer_data/preview', async c => {
    const teamId = await teamIdFor(c.req.param('accountId') ?? '');
    if (teamId === 'invalid') return c.json({ error: 'invalid account' }, 422);
    if (teamId === 'missing') return c.json({ error: 'not found' }, 404);
    const body = PreviewBody.safeParse(await c.req.json().catch(() => null));
    if (!body.success) return c.json({ error: 'invalid request' }, 422);
    const team = await findTeam(deps.db, teamId);
    if (!deps.appClientFor || !team) return c.json({ error: 'Magpie is not set up on this server.' }, 503);
    const app = deps.appClientFor(decrypt(team.botTokenEnc, deps.encryptionKey));
    try {
      const contact = await app.getContact(team.accountId, body.data.contact_id);
      const pair = await sectionPair(deps.db, teamId, 'customer_data');
      const data = (body.data.use_draft ? pair.draft : pair.live).value;
      const company = await companyOf(app, team.accountId, contact, data.enabled);
      const sources = { contact, conversation: NO_CONVERSATION, company };
      const details = fieldDetailsOf(data);
      return c.json({ facts: customerFacts(data.enabled, sources, details), values: customerReads(data.enabled, sources, details) });
    } catch (error) {
      if (error instanceof AppApiError && error.status === 404) return c.json({ error: NO_CONTACT }, 404);
      throw error;
    }
  });

  train.get('/:section', async c => {
    const section = c.req.param('section');
    if (!isSection(section)) return c.json({ error: 'Unknown section.' }, 404);
    const teamId = await teamIdFor(c.req.param('accountId') ?? '');
    if (teamId === 'invalid') return c.json({ error: 'invalid account' }, 422);
    if (teamId === 'missing') return c.json({ error: 'not found' }, 404);
    const pair = await pairJson(teamId, section);
    if (section === 'procedures') {
      const problems = await procedureProblems(teamId, (await sectionPair(deps.db, teamId, 'procedures')).draft.value.items);
      if (!problems) return c.json({ error: CANNOT_CHECK }, 503);
      return c.json({ ...pair, problems });
    }
    return c.json(section === 'customer_data' ? { ...pair, fields: CUSTOMER_FIELDS.map(({ key, label, description, from, type }) => ({ key, label, description, from, type })) } : pair);
  });

  train.put('/:section', async c => {
    const section = c.req.param('section');
    if (!isSection(section)) return c.json({ error: 'Unknown section.' }, 404);
    const teamId = await teamIdFor(c.req.param('accountId') ?? '');
    if (teamId === 'invalid') return c.json({ error: 'invalid account' }, 422);
    if (teamId === 'missing') return c.json({ error: 'not found' }, 404);
    const body = SaveBody.safeParse(await c.req.json().catch(() => null));
    if (!body.success) return c.json({ error: 'invalid request' }, 422);
    const parsed = parseSection(section, body.data.value);
    if (!parsed.ok) return c.json({ error: parsed.error }, 422);
    const saved = await saveSection(deps.db, teamId, section, parsed.value as never, body.data.updated_at);
    if (saved === 'stale') return c.json({ error: STALE_MESSAGE }, 409);
    return c.json(await pairJson(teamId, section));
  });

  return train;
}

const SnippetBody = z.object({ title: z.string(), body: z.string(), gap_id: z.number().int().positive().optional() });
const UseBody = z.object({ use_for_magpie: z.boolean() });
const SNIPPETS_FULL = `You can keep ${MAX_SNIPPETS} snippets. Delete one to add another.`;
const EMPTY_SNIPPET = 'A snippet needs a title and some text.';

const WrongBody = z.object({ question: z.string(), reply: z.string().min(1) });
const SuggestBody = z.object({
  question: z.string().trim().min(1, 'Add a question.').max(MAX_SNIPPET_TITLE, `Keep the question under ${MAX_SNIPPET_TITLE} characters.`),
  answer: z.string().trim().min(1, 'Add an answer.').max(MAX_ANSWER, `Keep the answer under ${MAX_ANSWER.toLocaleString('en')} characters.`),
  by: z.string().min(1).max(200),
});

// What the team gives Magpie to read, and the questions it could not answer. Mounted at /internal/accounts/:accountId.
export function contentRoutes(deps: InternalDeps): Hono {
  const content = new Hono();

  async function teamIdFor(accountParam: string): Promise<number | null> {
    const accountId = AccountId.safeParse(accountParam);
    return accountId.success ? ((await getAccountState(deps.db, accountId.data))?.teamId ?? null) : null;
  }

  // The snippet's title and text, trimmed, or the 422 sentence to give.
  function checkedSnippet(body: z.infer<typeof SnippetBody>): { title: string; body: string } | string {
    const title = body.title.trim();
    const text = body.body.trim();
    if (!title || !text || title.length > MAX_SNIPPET_TITLE) return EMPTY_SNIPPET;
    if (text.length > MAX_SNIPPET_BODY) return 'Snippets can be 5,000 characters at most.';
    return { title, body: text };
  }

  content.post('/snippets', async c => {
    const teamId = await teamIdFor(c.req.param('accountId') ?? '');
    if (teamId === null) return c.json({ error: 'not found' }, 404);
    const body = SnippetBody.safeParse(await c.req.json().catch(() => null));
    if (!body.success) return c.json({ error: EMPTY_SNIPPET }, 422);
    const snippet = checkedSnippet(body.data);
    if (typeof snippet === 'string') return c.json({ error: snippet }, 422);
    // A question already on the Answers page is answered there, so an older answer is replaced and not contradicted.
    const answerId = body.data.gap_id ? await answerIdOf(deps.db, teamId, body.data.gap_id) : null;
    if (answerId !== null) {
      const saved = await answerQuestion(deps.db, teamId, answerId, { text: snippet.body, question: snippet.title });
      if (saved === 'full') return c.json({ error: SNIPPETS_FULL }, 409);
      if (saved === 'gone') return c.json({ error: 'not found' }, 404);
      await deps.enqueueSync(teamId);
      await deps.refreshVoice?.(teamId);
      return c.body(null, 204);
    }
    const source = await addSnippet(deps.db, teamId, snippet);
    if (source === 'full') return c.json({ error: SNIPPETS_FULL }, 409);
    if (body.data.gap_id) await finishGap(deps.db, teamId, body.data.gap_id);
    await deps.enqueueSync(teamId);
    return c.json({ source: sourceJson(source) }, 201);
  });

  content.put('/snippets/:sourceId', async c => {
    const teamId = await teamIdFor(c.req.param('accountId') ?? '');
    const sourceId = AccountId.safeParse(c.req.param('sourceId'));
    if (teamId === null || !sourceId.success) return c.json({ error: 'not found' }, 404);
    const body = SnippetBody.safeParse(await c.req.json().catch(() => null));
    if (!body.success) return c.json({ error: EMPTY_SNIPPET }, 422);
    const snippet = checkedSnippet(body.data);
    if (typeof snippet === 'string') return c.json({ error: snippet }, 422);
    const source = await updateSnippet(deps.db, teamId, sourceId.data, snippet);
    if (!source) return c.json({ error: 'not found' }, 404);
    await deps.enqueueSync(teamId);
    return c.json({ source: sourceJson(source) });
  });

  content.patch('/sources/:sourceId', async c => {
    const teamId = await teamIdFor(c.req.param('accountId') ?? '');
    const sourceId = AccountId.safeParse(c.req.param('sourceId'));
    if (teamId === null || !sourceId.success) return c.json({ error: 'not found' }, 404);
    const body = UseBody.safeParse(await c.req.json().catch(() => null));
    if (!body.success) return c.json({ error: 'invalid request' }, 422);
    const source = await setSourceUse(deps.db, teamId, sourceId.data, body.data.use_for_magpie);
    if (!source) return c.json({ error: 'not found' }, 404);
    await deps.enqueueSync(teamId);
    return c.json({ source: sourceJson(source) });
  });

  content.put('/portals/:slug', async c => {
    const teamId = await teamIdFor(c.req.param('accountId') ?? '');
    if (teamId === null) return c.json({ error: 'not found' }, 404);
    const body = UseBody.safeParse(await c.req.json().catch(() => null));
    if (!body.success) return c.json({ error: 'invalid request' }, 422);
    if (!(await setPortalUse(deps.db, teamId, c.req.param('slug'), body.data.use_for_magpie))) return c.json({ error: 'not found' }, 404);
    await deps.enqueueSync(teamId);
    return c.json({ portals: (await listPortals(deps.db, teamId)).map(portalJson) });
  });

  // What Magpie missed in one conversation. The app checks that the person can open it.
  content.get('/conversations/:conversationId/gaps', async c => {
    const teamId = await teamIdFor(c.req.param('accountId') ?? '');
    const conversationId = AccountId.safeParse(c.req.param('conversationId'));
    if (teamId === null || !conversationId.success) return c.json({ gaps: [] });
    const gaps = await gapsIn(deps.db, teamId, conversationId.data);
    return c.json({
      gaps: gaps.map(gap => ({ id: gap.id, question: gap.question, answer: gap.answer, suggested_by: gap.suggestedBy, voice_agent_id: gap.voiceAgentId })),
    });
  });

  content.post('/conversations/:conversationId/gaps', async c => {
    const teamId = await teamIdFor(c.req.param('accountId') ?? '');
    const conversationId = AccountId.safeParse(c.req.param('conversationId'));
    const body = WrongBody.safeParse(await c.req.json().catch(() => null));
    if (teamId === null || !conversationId.success) return c.json({ error: 'not found' }, 404);
    if (!body.success) return c.json({ error: 'invalid request' }, 422);
    await reportWrong(deps.db, teamId, { conversationId: conversationId.data, ...body.data });
    return c.body(null, 204);
  });

  content.post('/conversations/:conversationId/gaps/:gapId/suggest', async c => {
    const teamId = await teamIdFor(c.req.param('accountId') ?? '');
    const conversationId = AccountId.safeParse(c.req.param('conversationId'));
    const gapId = AccountId.safeParse(c.req.param('gapId'));
    const body = SuggestBody.safeParse(await c.req.json().catch(() => null));
    if (!body.success) return c.json({ error: body.error.issues[0]!.message }, 422);
    if (teamId === null || !conversationId.success || !gapId.success) return c.json({ error: 'not found' }, 404);
    const saved = await suggestAnswer(deps.db, teamId, gapId.data, { conversationId: conversationId.data, ...body.data });
    return saved ? c.body(null, 204) : c.json({ error: 'not found' }, 404);
  });

  content.post('/conversations/:conversationId/gaps/:gapId/dismiss', async c => {
    const teamId = await teamIdFor(c.req.param('accountId') ?? '');
    const conversationId = AccountId.safeParse(c.req.param('conversationId'));
    const gapId = AccountId.safeParse(c.req.param('gapId'));
    if (teamId === null || !conversationId.success || !gapId.success) return c.json({ error: 'not found' }, 404);
    return (await dismissGap(deps.db, teamId, conversationId.data, gapId.data)) ? c.body(null, 204) : c.json({ error: 'not found' }, 404);
  });

  return content;
}

const QuestionBody = z.object({ question: z.string(), expected: z.string() });
const EMPTY_QUESTION = 'Write a question and what a good answer says.';
const questionJson = (item: TestQuestion) => ({ id: item.id, question: item.question, expected: item.expected, created_at: item.createdAt });

// Question sets for the Test page, mounted at /internal/accounts/:accountId like contentRoutes.
export function questionRoutes(deps: InternalDeps): Hono {
  const questions = new Hono();

  async function teamIdFor(accountParam: string): Promise<number | null> {
    const accountId = AccountId.safeParse(accountParam);
    return accountId.success ? ((await getAccountState(deps.db, accountId.data))?.teamId ?? null) : null;
  }

  questions.get('/questions', async c => {
    const teamId = await teamIdFor(c.req.param('accountId') ?? '');
    if (teamId === null) return c.json({ questions: [] });
    return c.json({ questions: (await listQuestions(deps.db, teamId)).map(questionJson) });
  });

  questions.post('/questions', async c => {
    const teamId = await teamIdFor(c.req.param('accountId') ?? '');
    if (teamId === null) return c.json({ error: 'not found' }, 404);
    const body = QuestionBody.safeParse(await c.req.json().catch(() => null));
    if (!body.success) return c.json({ error: EMPTY_QUESTION }, 422);
    const question = body.data.question.trim();
    const expected = body.data.expected.trim();
    if (!question || !expected) return c.json({ error: EMPTY_QUESTION }, 422);
    if (question.length > MAX_QUESTION) return c.json({ error: `Questions can be ${MAX_QUESTION} characters at most.` }, 422);
    if (expected.length > MAX_EXPECTED) return c.json({ error: 'Good answers can be 1,000 characters at most.' }, 422);
    const added = await addQuestion(deps.db, teamId, { question, expected });
    if (added === 'full') return c.json({ error: QUESTIONS_FULL }, 409);
    return c.json(questionJson(added), 201);
  });

  // Registered before :id so "run" is never read as an id.
  questions.post('/questions/run', async c => {
    const teamId = await teamIdFor(c.req.param('accountId') ?? '');
    if (teamId === null) return c.json({ error: 'not found' }, 404);
    const started = await startQuestionRun(deps.db, teamId);
    if (started === 'empty') return c.json({ error: 'Add a question first.' }, 422);
    if (started === 'running') return c.json({ error: 'A test is already running.' }, 409);
    await deps.enqueueQuestions(started);
    return c.json({ id: started }, 202);
  });

  questions.delete('/questions/:id', async c => {
    const teamId = await teamIdFor(c.req.param('accountId') ?? '');
    const id = AccountId.safeParse(c.req.param('id'));
    if (teamId === null || !id.success || !(await removeQuestion(deps.db, teamId, id.data))) return c.json({ error: 'not found' }, 404);
    return c.body(null, 204);
  });

  return questions;
}
