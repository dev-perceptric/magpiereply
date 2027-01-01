import { Hono, type Context } from 'hono';
import { z } from 'zod';
import type { InternalDeps } from '../internal.js';
import { newestConversations } from '../jobs/draft.js';
import { listPortals } from '../content.js';
import { getAccountState } from '../repo.js';
import { listSources } from '../sources.js';
import { turnForAsk } from '../turns.js';
import { dropChange, dropSet, keepChange, keepSet, undoSet } from './apply.js';
import { aiUsage, limitMessage, reserveAiRequest, type AiKind } from './limits.js';
import { createMcpKey, DEFAULT_MCP_KEY_DAYS, listMcpKeys, MCP_ACCESS, MCP_KEY_DAYS, revokeMcpKey } from './mcp-keys.js';
import { createSet, finishSet, getSet, listSets, SET_FULL } from './store.js';
import { suggest, Suggestions } from './suggest.js';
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
export const MAX_CONVERSATIONS = 150;
const MAX_MESSAGES = 20;
const MAX_MESSAGE = 2000;
const KEYS_FULL = 'You can have 5 keys. Revoke one to make another.';
// Rails passes these on to the person as they are.
const TURN_GONE = "That turn isn't there anymore.";
const DRAFT_GONE = "That draft isn't there anymore.";
const NOTHING_FIT = "Magpie couldn't use any of these. Ask your AI app to follow the format in the prompt, then paste its new answer.";
const KEY_GONE = 'That key was already revoked.';
const NOT_READY = 'Magpie is not set up on this server.';

const Id = z.coerce.number().int().positive();
export const by = z.string().trim().max(MAX_BY).nullable().optional();
const Section = z.enum(AI_SECTIONS);

const AskBody = z.object({
  request: z.string().trim().min(1).max(MAX_REQUEST),
  page: Section.nullable().default(null),
  turn_id: z.number().int().positive().nullable().default(null),
  by,
});
export const PastConversationBody = z.object({
  id: z.number().int().positive(),
  messages: z.array(z.object({ role: z.enum(['customer', 'agent']), content: z.string().max(MAX_MESSAGE) })).max(MAX_MESSAGES),
});
const DraftBody = z.object({
  section: z.enum(AI_SECTIONS.filter(section => section !== 'basics') as [string, ...string[]]),
  instructions: z.string().trim().max(MAX_REQUEST).default(''),
  conversations: z.array(PastConversationBody).max(MAX_CONVERSATIONS).default([]),
  by,
});
const KeepBody = z.object({ section: Section, value: z.unknown().optional(), by });
const ByBody = z.object({ by });
const PasteBody = Suggestions.extend({ by });
const KeyBody = z.object({
  name: z.string().trim().min(1).max(MAX_KEY_NAME),
  days: z.literal(MCP_KEY_DAYS).default(DEFAULT_MCP_KEY_DAYS),
  access: z.enum(MCP_ACCESS).default('suggest'),
  by,
});

export function draftingRoutes(deps: InternalDeps): Hono {
  const ai = new Hono();
  const mcpUrl = `${deps.publicUrl.replace(/\/+$/, '')}/mcp`;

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
    kind: 'ask' | 'draft',
    set: { section?: z.infer<typeof Section> | null; request: string; turnId?: number | null; by: string | null; input?: unknown },
  ): Promise<Response> {
    const reserved = await reserveAiRequest(deps.db, teamId, kind);
    if (typeof reserved === 'string') {
      const usage = await aiUsage(deps.db, teamId);
      return c.json({ error: limitMessage(reserved, kind, usage.resets_on) }, HTTP_TOO_MANY);
    }
    const setId = await createSet(deps.db, teamId, { origin: kind, ...set, usageId: reserved });
    if (typeof setId === 'string') {
      // Nothing ran, so the place goes back.
      await deps.db.query('delete from agent.usage where id = $1', [reserved]);
      return c.json({ error: SET_FULL }, HTTP_CONFLICT);
    }
    try {
      await deps.enqueueDraft!(setId);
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

  // An answer a person pasted from ChatGPT or another AI app. It's already written, so the set is ready to review.
  ai.post('/sets/paste', async c => {
    const teamId = await teamFor(c);
    if (typeof teamId !== 'number') return teamId;
    const body = PasteBody.safeParse(await c.req.json().catch(() => null));
    if (!body.success) return c.json({ error: NOTHING_FIT }, HTTP_UNPROCESSABLE);
    const made = await suggest(deps.db, teamId, body.data, body.data.by ?? null);
    if (made === 'full') return c.json({ error: SET_FULL }, HTTP_CONFLICT);
    if (made.saved === 0) {
      await deps.db.query('delete from agent.change_sets where team_id = $1 and id = $2', [teamId, made.setId]);
      return c.json({ error: NOTHING_FIT }, HTTP_UNPROCESSABLE);
    }
    return c.json({ ...(await shown(teamId, made.setId)), saved: made.saved, dropped: made.dropped }, HTTP_CREATED);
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

  // Takes a kept set back out of the draft.
  ai.post('/sets/:setId/undo', async c => {
    const teamId = await teamFor(c);
    if (typeof teamId !== 'number') return teamId;
    const setId = Id.safeParse(c.req.param('setId'));
    const body = ByBody.safeParse(await c.req.json().catch(() => ({})));
    if (!setId.success || !body.success) return c.json({ error: 'invalid request' }, HTTP_UNPROCESSABLE);
    if (!(await getSet(deps.db, teamId, setId.data))) return c.json({ error: DRAFT_GONE }, HTTP_NOT_FOUND);
    const { failed } = await undoSet(deps.db, teamId, setId.data, body.data.by ?? null);
    return failed.length > 0 ? c.json({ error: failed[0]!.error }, HTTP_CONFLICT) : c.json(await shown(teamId, setId.data));
  });

  // Keys for the MCP server (src/mcp-server.ts). The secret is shown once, when the key is made.
  ai.get('/mcp_keys', async c => {
    const teamId = await teamFor(c);
    if (typeof teamId !== 'number') return teamId;
    return c.json({ keys: await listMcpKeys(deps.db, teamId), url: mcpUrl });
  });

  ai.post('/mcp_keys', async c => {
    const teamId = await teamFor(c);
    if (typeof teamId !== 'number') return teamId;
    const body = KeyBody.safeParse(await c.req.json().catch(() => null));
    if (!body.success) return c.json({ error: 'invalid request', issues: body.error.issues }, HTTP_UNPROCESSABLE);
    const created = await createMcpKey(deps.db, teamId, { ...body.data, by: body.data.by ?? null });
    if (created === 'full') return c.json({ error: KEYS_FULL }, HTTP_CONFLICT);
    return c.json({ ...created, url: mcpUrl }, HTTP_CREATED);
  });

  ai.delete('/mcp_keys/:id', async c => {
    const teamId = await teamFor(c);
    if (typeof teamId !== 'number') return teamId;
    const id = Id.safeParse(c.req.param('id'));
    if (!id.success) return c.json({ error: 'invalid request' }, HTTP_UNPROCESSABLE);
    const body = ByBody.safeParse(await c.req.json().catch(() => ({})));
    const revokedBy = body.success ? (body.data.by ?? null) : null;
    return (await revokeMcpKey(deps.db, teamId, id.data, revokedBy)) ? c.json({ status: 'revoked' }) : c.json({ error: KEY_GONE }, HTTP_NOT_FOUND);
  });

  return ai;
}
