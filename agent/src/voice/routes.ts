import { randomUUID } from 'node:crypto';
import { Hono, type Context } from 'hono';
import { z } from 'zod';
import { finishGap } from '../content.js';
import type { Db } from '../db.js';
import { aiTrainFor } from '../drafting/store.js';
import { lookupTools } from '../lookups/index.js';
import { getAccountState } from '../repo.js';
import { planHasVoice } from '../trust.js';
import { openCall } from './calls.js';
import { CartesiaError } from './cartesia.js';
import { EMOTIONS, LANGUAGES, LIMITS, MAX, MAX_LANGUAGES, MODELS, REGIONS } from './options.js';
import { audioKey } from './public.js';
import { deleteAgent, openTestCall, publishAgent, teachAgent, type VoiceDeps } from './publisher.js';
import { fromChat } from './from-chat.js';
import { JOBS, newDraft, VoiceDraft, type Job } from './settings.js';
import {
  addNumber,
  callsLimited,
  createAgent,
  findAgent,
  findCall,
  listAgents,
  listCalls,
  listNumbers,
  monthUsage,
  saveDraft,
  setNumberAgent,
  type Usage,
  type VoiceAgent,
  type VoiceCall,
  type VoiceNumber,
} from './store.js';

// The dashboard's voice pages. Mounted under /internal/accounts/:accountId/voice, where only the app can reach them.

const MAX_AGENTS = 10;
const MAX_NUMBERS = 5;
const MAX_TEST_SECONDS = 5 * 60;
const FREE_TEST_SECONDS = 20 * 60;
// The browser hangs up first. This is for one that doesn't.
const GRACE_SECONDS = 15;

const Id = z.coerce.number().int().positive();
const NewAgent = z.object({
  name: z.string().trim().min(1, 'Add a name.').max(MAX.name),
  job: z.enum(Object.keys(JOBS) as [Job, ...Job[]]),
  timezone: z.string().max(60).optional(),
  // Starts from the chat agent's policies and procedures instead of a blank page.
  from_chat: z.boolean().default(false),
});
const SaveBody = z.object({ draft: z.unknown(), updated_at: z.iso.datetime({ offset: true }) });
const EndTest = z.object({ seconds: z.number().min(0) });
const AgentId = z.object({ agent_id: Id.nullable() });
const NewNumber = z.object({ label: z.string().trim().min(1, 'Add a label for the number.').max(60) });
const TwilioNumber = NewNumber.extend({
  number: z.string().trim().regex(/^\+[1-9]\d{6,14}$/, 'Write the phone number with its country code, like +14155550100.'),
  account_sid: z.string().trim().regex(/^AC[0-9a-f]{32}$/i, 'An Account SID starts with AC and has 34 characters.'),
  api_key_sid: z.string().trim().regex(/^SK[0-9a-f]{32}$/i, 'An API key SID starts with SK and has 34 characters.'),
  api_key_secret: z.string().trim().min(1, 'Add the API key secret.').max(200),
  region: z.enum(['us1', 'ie1', 'au1']).default('us1'),
});
const TeachBody = z.object({
  gap_id: Id.optional(),
  title: z.string().trim().min(1).max(MAX.contentTitle),
  body: z.string().trim().min(1).max(MAX.contentBody),
  voice_agent_ids: z.array(Id).max(MAX_AGENTS),
});

const NO_USAGE: Usage = { calls: 0, seconds: 0, testSeconds: 0 };
const minutesLeft = (usage: Usage): number => Math.ceil(Math.max(0, FREE_TEST_SECONDS - usage.testSeconds) / 60);

const numberJson = (number: VoiceNumber) => ({ id: number.id, number: number.number, label: number.label, kind: number.kind, agent_id: number.agentId });

function agentJson(agent: VoiceAgent, usage: Usage, numbers: VoiceNumber[]) {
  return {
    id: agent.id,
    name: agent.draft.name,
    job: agent.draft.job,
    voice: agent.draft.voice,
    languages: agent.draft.languages,
    published_at: agent.publishedAt?.toISOString() ?? null,
    unpublished: JSON.stringify(agent.draft) !== JSON.stringify(agent.live),
    numbers: numbers.filter(number => number.agentId === agent.id).map(numberJson),
    calls: usage.calls,
    minutes: Math.ceil(usage.seconds / 60),
    test_minutes_left: minutesLeft(usage),
  };
}

const callJson = (call: VoiceCall) => ({
  id: call.id,
  agent_id: call.agentId,
  agent_name: call.agentName,
  from: call.from,
  started_at: call.startedAt.toISOString(),
  seconds: call.seconds,
  outcome: call.outcome,
  summary: call.summary,
  conversation_id: call.conversationId,
});

const firstProblem = (error: z.ZodError): string => error.issues[0]?.message ?? 'Something in the form isn’t right.';

async function statusFor(voice: VoiceDeps | undefined, accountId: number, teamId: number | undefined): Promise<'ready' | 'not_set_up' | 'not_enabled'> {
  if (!voice) return 'not_set_up';
  const allowed = voice.accounts === 'all' || voice.accounts.includes(accountId) || (teamId !== undefined && (await planHasVoice(voice.db, teamId)));
  return allowed ? 'ready' : 'not_enabled';
}

export function voiceRoutes(db: Db, voice: VoiceDeps | undefined): Hono {
  const app = new Hono();

  // The team, when this account may use voice. Every route but the first needs one.
  async function teamFor(c: Context): Promise<{ deps: VoiceDeps; teamId: number; accountId: number } | null> {
    const accountId = Id.safeParse(c.req.param('accountId'));
    if (!accountId.success) return null;
    const teamId = (await getAccountState(db, accountId.data))?.teamId;
    if (teamId === undefined || (await statusFor(voice, accountId.data, teamId)) !== 'ready') return null;
    return { deps: voice!, teamId, accountId: accountId.data };
  }
  async function agentFor(c: Context): Promise<{ deps: VoiceDeps; teamId: number; agent: VoiceAgent } | null> {
    const team = await teamFor(c);
    const agentId = Id.safeParse(c.req.param('agentId'));
    const agent = team && agentId.success ? await findAgent(db, team.teamId, agentId.data) : null;
    return team && agent ? { ...team, agent } : null;
  }
  const missing = (c: Context) => c.json({ error: 'That voice agent isn’t there any more.' }, 404);

  app.onError((error, c) => {
    if (!(error instanceof CartesiaError)) throw error;
    console.error('[voice] Cartesia:', error.message);
    return c.json({ error: error.message }, 502);
  });

  app.get('/', async c => {
    const accountId = Id.safeParse(c.req.param('accountId'));
    const teamId = accountId.success ? (await getAccountState(db, accountId.data))?.teamId : undefined;
    const status = accountId.success ? await statusFor(voice, accountId.data, teamId) : 'not_enabled';
    if (status !== 'ready' || teamId === undefined) return c.json({ status, limited: false, agents: [], numbers: [] });
    const [agents, numbers, usage, limited] = await Promise.all([
      listAgents(db, teamId),
      listNumbers(db, teamId),
      monthUsage(db, teamId, MAX_TEST_SECONDS),
      callsLimited(db, teamId),
    ]);
    return c.json({ status, limited, agents: agents.map(agent => agentJson(agent, usage.get(agent.id) ?? NO_USAGE, numbers)), numbers: numbers.map(numberJson) });
  });

  // The lists the editor offers, and every voice with a link to hear it.
  app.get('/options', async c => {
    const team = await teamFor(c);
    if (!team) return missing(c);
    const key = audioKey(team.deps.encryptionKey, 'samples');
    const voices = (await team.deps.voices()).map(item => ({
      ...item,
      sample_url: new URL(`/voice/samples/${encodeURIComponent(item.id)}?key=${key}`, team.deps.publicUrl).toString(),
    }));
    const lookups = team.deps.apps ? await lookupTools(team.deps.apps, team.teamId, 'call') : [];
    return c.json({
      voices,
      languages: LANGUAGES,
      regions: REGIONS,
      max_languages: MAX_LANGUAGES,
      emotions: EMOTIONS,
      models: MODELS.map(model => ({ id: model.id, name: model.name, fixed_temperature: Boolean(model.fixedTemperature) })),
      limits: LIMITS,
      max: MAX,
      lookups: lookups.map(lookup => lookup.title),
    });
  });

  app.post('/agents', async c => {
    const team = await teamFor(c);
    if (!team) return missing(c);
    const body = NewAgent.safeParse(await c.req.json().catch(() => null));
    if (!body.success) return c.json({ error: firstProblem(body.error) }, 422);
    if ((await listAgents(db, team.teamId)).length >= MAX_AGENTS) return c.json({ error: `You can have ${MAX_AGENTS} voice agents. Delete one to add another.` }, 409);
    const business = (await db.query<{ name: string }>('select name from agent.teams where id = $1', [team.teamId])).rows[0]!.name;
    const blank = newDraft({ ...body.data, business });
    const draft = VoiceDraft.safeParse(body.data.from_chat ? fromChat(blank, await aiTrainFor(db, team.teamId)) : blank);
    if (!draft.success) return c.json({ error: firstProblem(draft.error) }, 422);
    const agent = await createAgent(db, team.teamId, draft.data);
    return c.json({ agent: agentJson(agent, NO_USAGE, []) }, 201);
  });

  const full = async (teamId: number, agent: VoiceAgent) => {
    const [numbers, usage] = await Promise.all([listNumbers(db, teamId), monthUsage(db, teamId, MAX_TEST_SECONDS)]);
    return { agent: agentJson(agent, usage.get(agent.id) ?? NO_USAGE, numbers), draft: agent.draft, updated_at: agent.updatedAt.toISOString() };
  };

  app.get('/agents/:agentId', async c => {
    const found = await agentFor(c);
    return found ? c.json(await full(found.teamId, found.agent)) : missing(c);
  });

  app.put('/agents/:agentId', async c => {
    const found = await agentFor(c);
    if (!found) return missing(c);
    const body = SaveBody.safeParse(await c.req.json().catch(() => null));
    if (!body.success) return c.json({ error: 'invalid request' }, 422);
    const draft = VoiceDraft.safeParse(body.data.draft);
    if (!draft.success) return c.json({ error: firstProblem(draft.error) }, 422);
    const saved = await saveDraft(db, found.agent, draft.data, body.data.updated_at);
    if (!saved) return c.json({ error: 'Someone else changed this agent. Reload the page to see their changes.' }, 409);
    return c.json(await full(found.teamId, saved));
  });

  app.delete('/agents/:agentId', async c => {
    const found = await agentFor(c);
    if (!found) return missing(c);
    await deleteAgent(found.deps, found.agent);
    return c.body(null, 204);
  });

  app.post('/agents/:agentId/publish', async c => {
    const found = await agentFor(c);
    if (!found) return missing(c);
    return c.json(await full(found.teamId, await publishAgent(found.deps, found.agent)));
  });

  // Opens a test call from the browser. The page talks to Cartesia itself, with a token that works once.
  app.post('/agents/:agentId/tests', async c => {
    const found = await agentFor(c);
    if (!found) return missing(c);
    const { deps, agent, teamId } = found;
    const usage = (await monthUsage(db, teamId, MAX_TEST_SECONDS)).get(agent.id) ?? NO_USAGE;
    if (minutesLeft(usage) === 0) return c.json({ error: `This agent has used its ${FREE_TEST_SECONDS / 60} test minutes for this month.` }, 429);
    const session = await openTestCall(deps, agent);
    await openCall(db, { agent, test: true, cartesiaCallId: session.call_id });
    // Most calls are over by then, and Cartesia answers that there's nothing to stop.
    setTimeout(() => void deps.client.cancelCall(session.call_id).catch(() => undefined), (MAX_TEST_SECONDS + GRACE_SECONDS) * 1000).unref();
    return c.json({ url: session.url, token: session.token, call_id: session.call_id, max_seconds: MAX_TEST_SECONDS }, 201);
  });

  // The browser says how long the test was. Cartesia's own length replaces it a moment later.
  app.post('/agents/:agentId/tests/:callId/end', async c => {
    const found = await agentFor(c);
    const body = EndTest.safeParse(await c.req.json().catch(() => null));
    if (!found || !body.success) return missing(c);
    await db.query('update agent.voice_calls set seconds = $3 where voice_agent_id = $1 and cartesia_call_id = $2 and test and seconds is null', [
      found.agent.id,
      c.req.param('callId'),
      Math.min(Math.round(body.data.seconds), MAX_TEST_SECONDS + GRACE_SECONDS),
    ]);
    const usage = (await monthUsage(db, found.teamId, MAX_TEST_SECONDS)).get(found.agent.id) ?? NO_USAGE;
    return c.json({ test_minutes_left: minutesLeft(usage) });
  });

  app.get('/calls', async c => {
    const team = await teamFor(c);
    if (!team) return missing(c);
    const agentId = Id.optional().safeParse(c.req.query('agent_id'));
    const before = Id.optional().safeParse(c.req.query('before'));
    const calls = await listCalls(db, team.teamId, { agentId: agentId.data, before: before.data });
    return c.json({ calls: calls.map(callJson) });
  });

  app.get('/calls/:callId', async c => {
    const team = await teamFor(c);
    const callId = Id.safeParse(c.req.param('callId'));
    const call = team && callId.success ? await findCall(db, callId.data) : null;
    if (!team || !call || call.teamId !== team.teamId) return c.json({ error: 'That call isn’t there any more.' }, 404);
    const recording = new URL(`/voice/recordings/${call.id}?key=${audioKey(team.deps.encryptionKey, `call ${call.id}`)}`, team.deps.publicUrl).toString();
    return c.json({
      call: { ...callJson(call), transcript: call.transcript, message: call.message, verified_email: call.verifiedEmail, recording_url: call.recorded ? recording : null },
    });
  });

  // A US number from Cartesia. It comes out of the account's own allowance, so each team gets a few at most.
  app.post('/numbers', async c => {
    const team = await teamFor(c);
    if (!team) return missing(c);
    const body = NewNumber.safeParse(await c.req.json().catch(() => null));
    if (!body.success) return c.json({ error: firstProblem(body.error) }, 422);
    if ((await listNumbers(db, team.teamId)).length >= MAX_NUMBERS) return c.json({ error: `You can have ${MAX_NUMBERS} phone numbers.` }, 409);
    const made = await team.deps.client.provisionNumber(`MagpieReply ${team.accountId} · ${body.data.label}`);
    const number = await addNumber(db, team.teamId, { number: made.number, label: body.data.label, kind: 'cartesia', cartesiaId: made.id });
    return c.json({ number: numberJson(number) }, 201);
  });

  // The team's own Twilio number. Their API key goes to Cartesia, which checks it with Twilio, and isn't kept here.
  app.post('/numbers/twilio', async c => {
    const team = await teamFor(c);
    if (!team) return missing(c);
    const body = TwilioNumber.safeParse(await c.req.json().catch(() => null));
    if (!body.success) return c.json({ error: firstProblem(body.error) }, 422);
    if ((await listNumbers(db, team.teamId)).length >= MAX_NUMBERS) return c.json({ error: `You can have ${MAX_NUMBERS} phone numbers.` }, 409);
    const { number, label, ...account } = body.data;
    // Knowing an Account SID doesn't prove it's theirs, so a link another team made is never used.
    const linked = await db.query<{ team_id: string; cartesia_id: string }>('select team_id, cartesia_id from agent.voice_twilio_accounts where account_sid = $1 and region = $2', [
      account.account_sid,
      account.region,
    ]);
    const link = linked.rows[0];
    if (link && Number(link.team_id) !== team.teamId) return c.json({ error: 'Another team already linked that Twilio account.' }, 409);
    let providerId = link?.cartesia_id;
    if (!providerId) {
      providerId = (await team.deps.client.linkTwilio(account, `MagpieReply ${team.accountId}`)).id;
      await db.query('insert into agent.voice_twilio_accounts (account_sid, region, team_id, cartesia_id) values ($1, $2, $3, $4)', [
        account.account_sid,
        account.region,
        team.teamId,
        providerId,
      ]);
    }
    const made = await team.deps.client.importNumber(number, label, providerId);
    return c.json({ number: numberJson(await addNumber(db, team.teamId, { number: made.number, label, kind: 'twilio', cartesiaId: made.id })) }, 201);
  });

  async function numberFor(c: Context): Promise<{ deps: VoiceDeps; teamId: number; number: VoiceNumber } | null> {
    const team = await teamFor(c);
    const number = team && (await listNumbers(db, team.teamId)).find(row => row.id === Number(c.req.param('numberId')));
    return team && number ? { ...team, number } : null;
  }
  const noNumber = (c: Context) => c.json({ error: 'That phone number isn’t there any more.' }, 404);

  // Picks the agent that answers a number, or none.
  app.put('/numbers/:numberId', async c => {
    const found = await numberFor(c);
    const body = AgentId.safeParse(await c.req.json().catch(() => null));
    if (!found || !body.success) return noNumber(c);
    const agent = body.data.agent_id === null ? null : await findAgent(db, found.teamId, body.data.agent_id);
    if (body.data.agent_id !== null && !agent) return missing(c);
    if (agent && !agent.cartesiaAgentId) return c.json({ error: `Publish ${agent.draft.name} first, so callers reach a finished agent.` }, 409);
    await found.deps.client.assignNumber(found.number.cartesiaId, agent?.cartesiaAgentId ?? null);
    await setNumberAgent(db, found.number.id, agent?.id ?? null);
    return c.json({ number: numberJson({ ...found.number, agentId: agent?.id ?? null }) });
  });

  // Gives a Cartesia number back for good. A Twilio one stays in the team's Twilio account.
  app.delete('/numbers/:numberId', async c => {
    const found = await numberFor(c);
    if (!found) return noNumber(c);
    if (found.number.agentId !== null) await found.deps.client.assignNumber(found.number.cartesiaId, null);
    await found.deps.client.releaseNumber(found.number.cartesiaId);
    await db.query('delete from agent.voice_numbers where id = $1', [found.number.id]);
    return c.body(null, 204);
  });

  // AI training from the inbox: one answer, added to what the chosen agents know. It's live right away.
  app.post('/teach', async c => {
    const team = await teamFor(c);
    if (!team) return missing(c);
    const body = TeachBody.safeParse(await c.req.json().catch(() => null));
    if (!body.success) return c.json({ error: 'Add a question and an answer.' }, 422);
    const agents = await Promise.all(body.data.voice_agent_ids.map(id => findAgent(db, team.teamId, id)));
    for (const agent of agents) {
      if (!agent) return missing(c);
      if (agent.draft.content.length >= MAX.content) return c.json({ error: `${agent.draft.name} already has ${MAX.content} content items.` }, 409);
    }
    for (const agent of agents) await teachAgent(team.deps, agent!, { id: randomUUID(), title: body.data.title, body: body.data.body });
    if (body.data.gap_id) await finishGap(db, team.teamId, body.data.gap_id);
    return c.body(null, 204);
  });

  return app;
}
