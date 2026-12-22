import { Hono, type Context } from 'hono';
import { z } from 'zod';
import type { InternalDeps } from '../internal.js';
import { newestConversations } from '../jobs/draft.js';
import { listPortals } from '../content.js';
import { getAccountState } from '../repo.js';
import { listSources } from '../sources.js';
import { turnForAsk } from '../turns.js';
import { dropChange, dropSet, keepChange, keepSet } from './apply.js';
import { aiUsage, limitMessage, reserveAiRequest, type AiKind } from './limits.js';
import { createMcpKey, listMcpKeys, revokeMcpKey } from './mcp-keys.js';
import { createSet, finishSet, getSet, listSets, SET_FULL } from './store.js';
import { AI_SECTIONS, MAX_REQUEST } from './types.js';

// Ask AI, Draft with AI, and Keep and Drop for the changes they propose. Every AI request starts a job and answers
// 202; the dashboard polls the set until it is ready or failed.

const HTTP_CREATED = 201;
const HTTP_ACCEPTED = 202;
const HTTP_NOT_FOUND = 404;
const HTTP_CONFLICT = 409;
const HTTP_UNPROCESSABLE = 422;
const HTTP_TOO_MANY = 429;
const HTTP_UNAVAILABLE = 503;
const MAX_BY = 100;
const MAX_KEY_NAME = 60;
// Rails may send up to a build's worth; the job sends the brain the newest 40.
const MAX_CONVERSATIONS = 150;
const MAX_MESSAGES = 20;
const MAX_MESSAGE = 2000;
const BUILD_RUNNING = "Magpie is still building. It'll be ready in a few minutes.";
const BUILD_READING = "Magpie is still reading your content. Build once it's ready.";
const BUILD_EMPTY = 'Add a website, a file or a help center first, or let Magpie read past conversations.';
const KEYS_FULL = 'You can have 5 keys. Revoke one to make another.';
// Rails passes these on to the person as they are.
const TURN_GONE = "That turn isn't there anymore.";
const DRAFT_GONE = "That draft isn't there anymore.";
const KEY_GONE = 'That key was already revoked.';
const NOT_READY = 'Magpie is not set up on this server.';

const Id = z.coerce.number().int().positive();
const by = z.string().trim().max(MAX_BY).nullable().optional();
const Section = z.enum(AI_SECTIONS);

const AskBody = z.object({
  request: z.string().trim().min(1).max(MAX_REQUEST),
  page: Section.nullable().default(null),
  turn_id: z.number().int().positive().nullable().default(null),
  by,
});
const Conversation = z.object({
  id: z.number().int().positive(),
  messages: z.array(z.object({ role: z.enum(['customer', 'agent']), content: z.string().max(MAX_MESSAGE) })).max(MAX_MESSAGES),
});
const DraftBody = z.object({
  section: z.enum(AI_SECTIONS.filter(section => section !== 'basics') as [string, ...string[]]),
  instructions: z.string().trim().max(MAX_REQUEST).default(''),
  conversations: z.array(Conversation).max(MAX_CONVERSATIONS).default([]),
  by,
});
const BuildBody = z.object({ conversations: z.array(Conversation).max(MAX_CONVERSATIONS).default([]), by });
const KeepBody = z.object({ section: Section, value: z.unknown().optional(), by });
const ByBody = z.object({ by });
const KeyBody = z.object({ name: z.string().trim().min(1).max(MAX_KEY_NAME), by });

export function draftingRoutes(deps: InternalDeps): Hono {
  const ai = new Hono();

  // The team for the account in the path, or the answer to send instead.
  async function teamFor(c: Context): Promise<number | Response> {
    const accountId = Id.safeParse(c.req.param('accountId'));
    if (!accountId.success) return c.json({ error: 'invalid account' }, HTTP_UNPROCESSABLE);
    const state = await getAccountState(deps.db, accountId.data);
    return state ? state.teamId : c.json({ error: 'not found' }, HTTP_NOT_FOUND);
  }

  async function shown(teamId: number, setId: number) {
    return (await getSet(deps.db, teamId, setId))!;
  }

  // Reserves the month's place, creates the set as working, queues its job and answers 202.
  async function start(
    c: Context,
    teamId: number,
    kind: AiKind,
    set: { section?: z.infer<typeof Section> | null; request: string; turnId?: number | null; by: string | null; input?: unknown },
  ): Promise<Response> {
    const reserved = await reserveAiRequest(deps.db, teamId, kind);
    if (typeof reserved === 'string') {
      const usage = await aiUsage(deps.db, teamId);
      return c.json({ error: limitMessage(reserved, kind, usage.resets_on) }, HTTP_TOO_MANY);
    }
    const setId = await createSet(deps.db, teamId, { origin: kind, ...set, usageId: reserved });
    if (setId === 'full') {
      // Nothing ran, so the place goes back.
      await deps.db.query('delete from agent.usage where id = $1', [reserved]);
      return c.json({ error: SET_FULL }, HTTP_CONFLICT);
    }
    try {
      await (kind === 'build' ? deps.enqueueBuild! : deps.enqueueDraft!)(setId);
    } catch (error) {
      await deps.db.query('delete from agent.usage where id = $1', [reserved]);
      await finishSet(deps.db, setId, { status: 'failed', error: NOT_READY });
      throw error;
    }
    return c.json({ set: (await shown(teamId, setId)).set }, HTTP_ACCEPTED);
  }

  ai.get('/usage', async c => {
    const teamId = await teamFor(c);
    if (typeof teamId !== 'number') return teamId;
    return c.json(await aiUsage(deps.db, teamId));
  });

  ai.get('/sets', async c => {
    const teamId = await teamFor(c);
    if (typeof teamId !== 'number') return teamId;
    return c.json({ sets: await listSets(deps.db, teamId) });
  });

  ai.get('/sets/:setId', async c => {
    const teamId = await teamFor(c);
    if (typeof teamId !== 'number') return teamId;
    const setId = Id.safeParse(c.req.param('setId'));
    if (!setId.success) return c.json({ error: 'invalid request' }, HTTP_UNPROCESSABLE);
    const found = await getSet(deps.db, teamId, setId.data);
    return found ? c.json(found) : c.json({ error: DRAFT_GONE }, HTTP_NOT_FOUND);
  });

  ai.post('/ask', async c => {
    const teamId = await teamFor(c);
    if (typeof teamId !== 'number') return teamId;
    const body = AskBody.safeParse(await c.req.json().catch(() => null));
    if (!body.success) return c.json({ error: 'invalid request', issues: body.error.issues }, HTTP_UNPROCESSABLE);
    if (!deps.enqueueDraft) return c.json({ error: NOT_READY }, HTTP_UNAVAILABLE);
    if (body.data.turn_id !== null && !(await turnForAsk(deps.db, teamId, body.data.turn_id))) {
      return c.json({ error: TURN_GONE }, HTTP_NOT_FOUND);
    }
    return start(c, teamId, 'ask', {
      section: body.data.page,
      request: body.data.request,
      turnId: body.data.turn_id,
      by: body.data.by ?? null,
    });
  });

  ai.post('/draft', async c => {
    const teamId = await teamFor(c);
    if (typeof teamId !== 'number') return teamId;
    const body = DraftBody.safeParse(await c.req.json().catch(() => null));
    if (!body.success) return c.json({ error: 'invalid request', issues: body.error.issues }, HTTP_UNPROCESSABLE);
    if (!deps.enqueueDraft) return c.json({ error: NOT_READY }, HTTP_UNAVAILABLE);
    return start(c, teamId, 'draft', {
      section: body.data.section as z.infer<typeof Section>,
      request: body.data.instructions,
      by: body.data.by ?? null,
      input: { conversations: newestConversations(body.data.conversations) },
    });
  });

  ai.post('/builds', async c => {
    const teamId = await teamFor(c);
    if (typeof teamId !== 'number') return teamId;
    const body = BuildBody.safeParse(await c.req.json().catch(() => null));
    if (!body.success) return c.json({ error: 'invalid request', issues: body.error.issues }, HTTP_UNPROCESSABLE);
    if (!deps.enqueueBuild) return c.json({ error: NOT_READY }, HTTP_UNAVAILABLE);
    const running = await deps.db.query(
      "select 1 from agent.change_sets where team_id = $1 and origin = 'build' and status = 'working' limit 1",
      [teamId],
    );
    if (running.rows.length > 0) return c.json({ error: BUILD_RUNNING }, HTTP_CONFLICT);
    const sources = await listSources(deps.db, teamId);
    if (sources.some(source => source.status === 'reading')) return c.json({ error: BUILD_READING }, HTTP_CONFLICT);
    const readable = sources.some(source => source.status === 'ready' && source.useForMagpie);
    const helpCenter = (await listPortals(deps.db, teamId)).some(portal => portal.useForMagpie && portal.articles > 0);
    if (!readable && !helpCenter && body.data.conversations.length === 0) return c.json({ error: BUILD_EMPTY }, HTTP_UNPROCESSABLE);
    return start(c, teamId, 'build', { request: '', by: body.data.by ?? null, input: { conversations: body.data.conversations } });
  });

  // The set a change belongs to, for this team only.
  async function changeSet(teamId: number, changeId: number): Promise<{ setId: number; status: string } | null> {
    const found = await deps.db.query<{ set_id: string; status: string }>(
      'select set_id, status from agent.changes where team_id = $1 and id = $2',
      [teamId, changeId],
    );
    return found.rows[0] ? { setId: Number(found.rows[0].set_id), status: found.rows[0].status } : null;
  }

  ai.post('/changes/:id/keep', async c => {
    const teamId = await teamFor(c);
    if (typeof teamId !== 'number') return teamId;
    const id = Id.safeParse(c.req.param('id'));
    const body = KeepBody.safeParse(await c.req.json().catch(() => null));
    if (!id.success || !body.success) return c.json({ error: 'invalid request' }, HTTP_UNPROCESSABLE);
    const home = await changeSet(teamId, id.data);
    if (!home) return c.json({ error: DRAFT_GONE }, HTTP_NOT_FOUND);
    const outcome = await keepChange(deps.db, teamId, id.data, { by: body.data.by ?? null, section: body.data.section, value: body.data.value });
    if (outcome !== 'kept') return c.json({ error: outcome.error }, outcome.status);
    return c.json(await shown(teamId, home.setId));
  });

  ai.post('/changes/:id/drop', async c => {
    const teamId = await teamFor(c);
    if (typeof teamId !== 'number') return teamId;
    const id = Id.safeParse(c.req.param('id'));
    const body = ByBody.safeParse(await c.req.json().catch(() => ({})));
    if (!id.success || !body.success) return c.json({ error: 'invalid request' }, HTTP_UNPROCESSABLE);
    // dropChange answers false for a missing change and for one already handled, so look it up first.
    const home = await changeSet(teamId, id.data);
    if (!home) return c.json({ error: DRAFT_GONE }, HTTP_NOT_FOUND);
    if (!(await dropChange(deps.db, teamId, id.data, body.data.by ?? null))) {
      return c.json({ error: 'This draft was already handled.' }, HTTP_CONFLICT);
    }
    return c.json(await shown(teamId, home.setId));
  });

  ai.post('/sets/:setId/keep', async c => {
    const teamId = await teamFor(c);
    if (typeof teamId !== 'number') return teamId;
    const setId = Id.safeParse(c.req.param('setId'));
    const body = ByBody.safeParse(await c.req.json().catch(() => ({})));
    if (!setId.success || !body.success) return c.json({ error: 'invalid request' }, HTTP_UNPROCESSABLE);
    if (!(await getSet(deps.db, teamId, setId.data))) return c.json({ error: DRAFT_GONE }, HTTP_NOT_FOUND);
    const { kept, failed } = await keepSet(deps.db, teamId, setId.data, body.data.by ?? null);
    return c.json({ ...(await shown(teamId, setId.data)), kept, failed });
  });

  ai.post('/sets/:setId/drop', async c => {
    const teamId = await teamFor(c);
    if (typeof teamId !== 'number') return teamId;
    const setId = Id.safeParse(c.req.param('setId'));
    const body = ByBody.safeParse(await c.req.json().catch(() => ({})));
    if (!setId.success || !body.success) return c.json({ error: 'invalid request' }, HTTP_UNPROCESSABLE);
    if (!(await getSet(deps.db, teamId, setId.data))) return c.json({ error: DRAFT_GONE }, HTTP_NOT_FOUND);
    const dropped = await dropSet(deps.db, teamId, setId.data, body.data.by ?? null);
    return c.json({ ...(await shown(teamId, setId.data)), dropped });
  });

  // Keys for the MCP server (src/mcp-server.ts). The secret is shown once, when the key is made.
  ai.get('/mcp_keys', async c => {
    const teamId = await teamFor(c);
    if (typeof teamId !== 'number') return teamId;
    return c.json({ keys: await listMcpKeys(deps.db, teamId) });
  });

  ai.post('/mcp_keys', async c => {
    const teamId = await teamFor(c);
    if (typeof teamId !== 'number') return teamId;
    const body = KeyBody.safeParse(await c.req.json().catch(() => null));
    if (!body.success) return c.json({ error: 'invalid request', issues: body.error.issues }, HTTP_UNPROCESSABLE);
    const created = await createMcpKey(deps.db, teamId, { name: body.data.name, by: body.data.by ?? null });
    if (created === 'full') return c.json({ error: KEYS_FULL }, HTTP_CONFLICT);
    return c.json({ ...created, url: `${deps.publicUrl.replace(/\/+$/, '')}/mcp` }, HTTP_CREATED);
  });

  ai.delete('/mcp_keys/:id', async c => {
    const teamId = await teamFor(c);
    if (typeof teamId !== 'number') return teamId;
    const id = Id.safeParse(c.req.param('id'));
    if (!id.success) return c.json({ error: 'invalid request' }, HTTP_UNPROCESSABLE);
    return (await revokeMcpKey(deps.db, teamId, id.data)) ? c.json({ status: 'revoked' }) : c.json({ error: KEY_GONE }, HTTP_NOT_FOUND);
  });

  return ai;
}
