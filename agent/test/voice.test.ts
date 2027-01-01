import { createHmac } from 'node:crypto';
import { saveRun, startRun } from '../src/answers/store.js';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import type { AppClient, VoiceCallRecord } from '../src/chatwoot.js';
import { gapsIn } from '../src/content.js';
import type { Db } from '../src/db.js';
import { createHttpApp } from '../src/http.js';
import { putCallInInbox } from '../src/jobs/voice-call.js';
import { signedByCartesia } from '../src/voice/calls.js';
import { createCartesiaClient } from '../src/voice/cartesia.js';
import { compileAgent } from '../src/voice/compile.js';
import { withNotice } from '../src/voice/notice.js';
import { sweepCallLimits } from '../src/voice/limits.js';
import { refreshAnswers, toolSecret, type VoiceDeps } from '../src/voice/publisher.js';
import { newDraft, VoiceDraft } from '../src/voice/settings.js';
import { createVoiceLibrary, toVoice } from '../src/voice/voices.js';
import { createTestTeam, ENCRYPTION_KEY, freshDb, INTERNAL_KEY, internalCall } from './helpers.js';

const PUBLIC_URL = 'https://agent.example.com';
const WEBHOOK_SECRET = `whsec_${Buffer.from('signing-key').toString('base64')}`;

let db: Db;
let teamId: number;
// Every request Cartesia got: "POST /v1/agents", with its body.
let sent: Array<{ what: string; body: any }>;
// Answers for one request, in place of the usual one.
let answers: Record<string, () => Response>;
let emails: Array<{ email: string; code: string }>;
let queued: number[];
let voice: VoiceDeps;

// Cartesia, as far as the service can tell. Each thing made gets an id like "agents-3".
const fakeCartesia = (async (input: string | URL, init?: RequestInit) => {
  const url = new URL(String(input));
  const what = `${init?.method ?? 'GET'} ${url.pathname}`;
  sent.push({ what, body: init?.body ? JSON.parse(String(init.body)) : undefined });
  if (answers[what]) return answers[what]();
  if (what === 'GET /voices') return Response.json({ data: [{ id: 'v1', name: 'Iris', language: 'en', is_owner: false, gender: 'feminine' }], has_more: false });
  if (url.pathname.endsWith('/sessions')) return Response.json({ url: 'wss://calls.example.com', token: 'once', call_id: 'test-call' });
  if (url.pathname.endsWith('/audio')) return new Response('sound', { headers: { 'content-type': 'audio/wav' } });
  if (init?.method === 'DELETE') return new Response(null, { status: 204 });
  const kind = url.pathname.split('/').filter(Boolean).at(-1);
  return Response.json({ id: init?.method === 'PATCH' ? kind : `${kind}-${sent.length}`, secret: WEBHOOK_SECRET, number: '+14155550199' });
}) as typeof fetch;

beforeEach(async () => {
  db ??= await freshDb();
  await db.query('truncate agent.teams, agent.voice_shared, agent.voice_removals restart identity cascade');
  ({ teamId } = await createTestTeam(db));
  [sent, answers, emails, queued] = [[], {}, [], []];
  const client = createCartesiaClient('cartesia-key-for-tests', fakeCartesia);
  voice = {
    db,
    encryptionKey: ENCRYPTION_KEY,
    publicUrl: PUBLIC_URL,
    client,
    voices: createVoiceLibrary(client),
    accounts: 'all',
    apps: { db, encryptionKey: ENCRYPTION_KEY, publicUrl: PUBLIC_URL, env: {} },
    appClientFor: () => ({ sendVerificationEmail: async (_account: number, email: string, code: string) => void emails.push({ email, code }) }) as unknown as AppClient,
    verificationEmails: true,
    enqueueCall: async id => void queued.push(id),
  };
});

afterAll(async () => {
  await db?.end();
});

function app() {
  return createHttpApp({
    db,
    encryptionKey: ENCRYPTION_KEY,
    enqueueTurn: async () => true,
    healthCheck: async () => undefined,
    voice,
    internal: {
      internalApiKey: INTERNAL_KEY,
      publicUrl: PUBLIC_URL,
      enqueueRead: async () => undefined,
      enqueueSync: async () => undefined,
      enqueueReplay: async () => undefined,
      enqueueQuestions: async () => undefined,
      voice,
    },
  });
}

async function call(method: string, path: string, body?: unknown, accountId = 1) {
  const response = await app().request(`/internal/accounts/${accountId}/voice${path}`, internalCall(method, body));
  return { status: response.status, body: response.status === 204 ? null : ((await response.json()) as any) };
}

async function makeAgent(change: Partial<VoiceDraft> = {}): Promise<number> {
  const { body } = await call('POST', '/agents', { name: 'Riley', job: 'support', timezone: 'America/New_York' });
  if (Object.keys(change).length > 0) await edit(body.agent.id, change);
  return body.agent.id;
}

async function edit(id: number, change: Partial<VoiceDraft>) {
  const { body } = await call('GET', `/agents/${id}`);
  return call('PUT', `/agents/${id}`, { draft: { ...body.draft, ...change }, updated_at: body.updated_at });
}

const requests = (what: string) => sent.filter(request => request.what === what);
const liveId = async (id: number) => (await db.query('select cartesia_agent_id from agent.voice_agents where id = $1', [id])).rows[0].cartesia_agent_id as string;

async function tool(name: string, agent: string, body: Record<string, unknown>, secret = toolSecret(ENCRYPTION_KEY)) {
  const response = await app().request(`/voice/tools/${name}`, {
    method: 'POST',
    headers: { 'x-magpie-secret': secret, 'content-type': 'application/json' },
    body: JSON.stringify({ cartesia_agent_id: agent, call_id: 'call-1', caller: '+14155550123', ...body }),
  });
  return { status: response.status, body: (await response.json()) as any };
}

async function endCall(agent: string, data: Record<string, unknown> = {}, secret = WEBHOOK_SECRET) {
  const body = JSON.stringify({
    type: 'call_ended',
    data: {
      id: 'call-1',
      agent_id: agent,
      status: 'completed',
      start_time: '2026-12-25T10:00:00Z',
      end_time: '2026-12-25T10:01:30Z',
      transcript: [
        { role: 'assistant', text: 'Thanks for calling Acme.', start_timestamp: 0 },
        { role: 'user', text: 'Where is my order?', start_timestamp: 4.2 },
        { role: 'assistant', text: 'Let me check.', start_timestamp: 6 },
        { role: 'assistant', text: 'It ships today.', start_timestamp: 8 },
      ],
      telephony_params: { from: '+14155550123', to: '+14155550199' },
      analysis: { summary: 'Asked about an order.' },
      zdr_enabled: false,
      ...data,
    },
  });
  const timestamp = String(Math.floor(Date.now() / 1000));
  const key = Buffer.from(secret.replace('whsec_', ''), 'base64');
  const signature = `v1,${createHmac('sha256', key).update(`msg.${timestamp}.${body}`).digest('base64')}`;
  return app().request('/voice/events', { method: 'POST', headers: { 'webhook-id': 'msg', 'webhook-timestamp': timestamp, 'webhook-signature': signature }, body });
}

describe('compiling an agent', () => {
  const draft = (change: Partial<VoiceDraft> = {}) => ({ ...newDraft({ name: 'Riley', business: 'Acme', job: 'support' as const }), ...change });

  it('starts from settings Cartesia accepts', () => {
    expect(VoiceDraft.safeParse(draft()).success).toBe(true);
    const { config } = compileAgent(draft(), []);
    expect(config.initial_message).toBe('Thanks for calling Acme. This is Riley. This call may be recorded. How can I help you today?');
    expect(config.initial_message_interruptions).toBe('ignore');
    expect(config.system_tools.transfer_to_number).toBeNull();
  });

  it('keeps the recording notice before the closing question', () => {
    expect(withNotice('Hi, this is Dr. Lee. How can I help?', 'Recorded.')).toBe('Hi, this is Dr. Lee. Recorded. How can I help?');
    expect(withNotice('Welcome', 'Recorded.')).toBe('Welcome. Recorded.');
  });

  it("splits a team's own double braces, so they can't reach a call variable", () => {
    const { instructions } = compileAgent(draft({ instructions: 'Say {{system__caller_id}}' }), []).config;
    expect(instructions).toContain('Say { {system__caller_id} }');
  });

  it('offers account lookups only with the caller check, and only when there are some', () => {
    const lookup = { name: 'lookup__points_1', description: 'Points balance.' };
    expect(compileAgent(draft({ account_access: true }), [lookup]).tools).toEqual(['take_message', 'send_code', 'check_code', 'look_up_account']);
    expect(compileAgent(draft({ account_access: true }), []).tools).toEqual(['take_message']);
    expect(compileAgent(draft(), [lookup]).config.instructions).toContain('You can’t see customer accounts.');
  });

  it('prefers what is written on the agent over a shared answer', () => {
    const { instructions } = compileAgent(draft({ content: [{ id: 'a', title: 'Return window?', body: 'Ask us.' }] }), [], [
      { title: 'return window?', body: '30 days.' },
      { title: 'Parking?', body: 'Behind the shop.' },
    ]).config;
    expect(instructions).toContain('Ask us.');
    expect(instructions).toContain('Behind the shop.');
    expect(instructions).not.toContain('30 days.');
  });

  it('moves content past the length limit into searchable documents', () => {
    const content = Array.from({ length: 8 }, (_, i) => ({ id: `item-${i}`, title: `Topic ${i}`, body: 'x'.repeat(4000) }));
    const { documents, config } = compileAgent(draft({ content }), []);
    expect(documents.map(document => document.name)).toEqual(['Topic 5', 'Topic 6', 'Topic 7']);
    expect(config.instructions).toContain('- Topic 7');
  });

  it('gives a regional voice its own accent, greeting and notice', () => {
    const { language } = compileAgent(
      draft({ languages: ['en', 'es'], language_settings: { es: { region: 'es-MX', voice: 'v9', greeting: 'Hola. ¿En qué puedo ayudarle?' } } }),
      [],
    ).config;
    expect(language).toEqual({
      primary: 'en',
      additional: ['es-MX'],
      presets: { 'es-MX': { voice_id: 'v9', initial_message: 'Hola. Esta llamada puede ser grabada. ¿En qué puedo ayudarle?' } },
    });
  });
});

describe('the voice pages', () => {
  it('say when voice is not set up or not open to the account', async () => {
    voice.accounts = [42];
    expect((await call('GET', '')).body.status).toBe('not_enabled');
    expect((await call('POST', '/agents', { name: 'Riley', job: 'support' })).status).toBe(404);
  });

  it('save a draft, and refuse one that would overwrite someone else', async () => {
    const id = await makeAgent();
    const { body } = await call('GET', `/agents/${id}`);
    const change = { draft: { ...body.draft, instructions: 'Be kind.' }, updated_at: body.updated_at };
    expect((await call('PUT', `/agents/${id}`, change)).body.draft.instructions).toBe('Be kind.');
    expect((await call('PUT', `/agents/${id}`, change)).status).toBe(409);
    expect((await edit(id, { speed: 9 })).body.error).toBe('Speed goes from 0.6 to 1.5.');
  });

  it("never show another team's agent or number", async () => {
    const id = await makeAgent();
    await createTestTeam(db, { accountId: 2, inboxId: 9 });
    expect((await call('GET', `/agents/${id}`, undefined, 2)).status).toBe(404);
    const { body } = await call('POST', '/numbers', { label: 'Main' });
    expect((await call('PUT', `/numbers/${body.number.id}`, { agent_id: null }, 2)).status).toBe(404);
  });

  it('list public voices only, with a link to hear each', async () => {
    expect(toVoice({ id: 'x', name: 'Private', language: 'en', is_owner: true })).toBeNull();
    const { body } = await call('GET', '/options');
    expect(body.voices).toHaveLength(1);
    expect(body.voices[0].sample_url).toMatch(/^https:\/\/agent\.example\.com\/voice\/samples\/v1\?key=/);
  });
});

describe('publishing', () => {
  it('makes the agent once, then updates it, and shares the tools and webhook', async () => {
    const id = await makeAgent();
    const { body } = await call('POST', `/agents/${id}/publish`);
    expect(body.agent).toMatchObject({ unpublished: false });
    await edit(id, { instructions: 'Be kind.' });
    expect((await call('GET', '')).body.agents[0].unpublished).toBe(true);
    await call('POST', `/agents/${id}/publish`);
    expect(requests('POST /v1/agents')).toHaveLength(1);
    expect(requests(`PATCH /v1/agents/${await liveId(id)}`)).toHaveLength(1);
    expect(requests('POST /v1/agents/webhooks')).toHaveLength(1);
    expect(requests('POST /v1/agents/tools').map(request => request.body.name)).toEqual(['take_message']);
  });

  it('makes the agent again after someone deleted it in Cartesia', async () => {
    const id = await makeAgent();
    await call('POST', `/agents/${id}/publish`);
    const old = await liveId(id);
    answers[`PATCH /v1/agents/${old}`] = () => Response.json({ message: 'Agent not found.' }, { status: 404 });
    expect((await call('POST', `/agents/${id}/publish`)).status).toBe(200);
    expect(await liveId(id)).not.toBe(old);
  });

  it('passes on why Cartesia refused, and keeps the old version live', async () => {
    const id = await makeAgent();
    answers['POST /v1/agents'] = () => Response.json({ message: 'Voice not found.' }, { status: 400 });
    const { status, body } = await call('POST', `/agents/${id}/publish`);
    expect([status, body.error]).toEqual([502, 'Voice not found.']);
    expect((await call('GET', `/agents/${id}`)).body.agent.published_at).toBeNull();
  });

  it('removes what only the old version used', async () => {
    const id = await makeAgent({ pronunciations: [{ word: 'Acme', say: 'AK-mee' }] });
    await call('POST', `/agents/${id}/publish`);
    await edit(id, { pronunciations: [] });
    await call('POST', `/agents/${id}/publish`);
    expect(sent.filter(request => request.what.startsWith('DELETE /pronunciation-dicts/'))).toHaveLength(1);
    expect((await db.query('select 1 from agent.voice_removals')).rows).toEqual([]);
  });

  it('deletes an agent and its test copy, and stops its numbers', async () => {
    const id = await makeAgent();
    await call('POST', `/agents/${id}/publish`);
    await call('POST', `/agents/${id}/tests`);
    const { body } = await call('POST', '/numbers', { label: 'Main' });
    await call('PUT', `/numbers/${body.number.id}`, { agent_id: id });
    expect((await call('DELETE', `/agents/${id}`)).status).toBe(204);
    expect(sent.filter(request => request.what.startsWith('DELETE /v1/agents/'))).toHaveLength(2);
    expect(sent.filter(request => request.what.startsWith('PATCH /agents/phone-numbers/')).at(-1)?.body).toEqual({ agent_id: null });
  });
});

describe('phone numbers', () => {
  it('need a published agent before they answer', async () => {
    const id = await makeAgent();
    const { body } = await call('POST', '/numbers', { label: 'Main' });
    expect((await call('PUT', `/numbers/${body.number.id}`, { agent_id: id })).status).toBe(409);
    await call('POST', `/agents/${id}/publish`);
    expect((await call('PUT', `/numbers/${body.number.id}`, { agent_id: id })).body.number.agent_id).toBe(id);
  });

  it("never use a Twilio account another team linked", async () => {
    await createTestTeam(db, { accountId: 2, inboxId: 9 });
    const twilio = { label: 'Main', number: '+14155550100', account_sid: `AC${'a'.repeat(32)}`, api_key_sid: `SK${'b'.repeat(32)}`, api_key_secret: 'shh' };
    expect((await call('POST', '/numbers/twilio', twilio)).status).toBe(201);
    expect(requests('POST /agents/phone-numbers/providers')[0]?.body).toMatchObject({ type: 'twilio', api_key_secret: 'shh' });
    expect((await call('POST', '/numbers/twilio', { ...twilio, number: '+14155550101' }, 2)).status).toBe(409);
    expect(JSON.stringify((await db.query('select * from agent.voice_twilio_accounts')).rows)).not.toContain('shh');
  });
});

describe('test calls', () => {
  it('use a private copy without transfers, and stop at the monthly limit', async () => {
    const id = await makeAgent({ transfers: [{ id: 'desk', name: 'Desk', number: '+14155550111', when: 'Billing disputes' }] });
    const { status, body } = await call('POST', `/agents/${id}/tests`);
    expect([status, body.token]).toEqual([201, 'once']);
    const made = requests('POST /v1/agents')[0]?.body;
    expect(made.name).toBe('Acme · Riley · Test');
    expect(made.config.system_tools.transfer_to_number).toBeNull();
    expect((await call('POST', `/agents/${id}/tests/test-call/end`, { seconds: 61 })).body.test_minutes_left).toBe(19);
    await db.query("insert into agent.voice_calls (team_id, voice_agent_id, cartesia_call_id, test, seconds) values ($1, $2, 'long', true, 1200)", [teamId, id]);
    expect((await call('POST', `/agents/${id}/tests`)).status).toBe(429);
  });
});

describe('during a call', () => {
  it('refuse a tool request without the shared secret', async () => {
    expect((await tool('take_message', 'any', {}, 'wrong')).status).toBe(401);
  });

  it('unlocks lookups only after the emailed code', async () => {
    const id = await makeAgent();
    await call('POST', `/agents/${id}/publish`);
    const agent = await liveId(id);
    expect((await tool('look_up_account', agent, { lookup: 'lookup__points_1' })).body.error).toBe('not_verified');
    await tool('send_code', agent, { email: 'Maya@example.com' });
    expect(emails).toEqual([{ email: 'maya@example.com', code: expect.stringMatching(/^\d{6}$/) }]);
    const right = emails[0]!.code;
    const wrong = right === '111111' ? '222222' : '111111';
    expect((await tool('check_code', agent, { code: wrong })).body.error).toBe('wrong_code');
    expect((await tool('check_code', agent, { code: right.split('').join(' ') })).body.result).toContain('verified');
    // Past the check now: this team has no such lookup.
    expect((await tool('look_up_account', agent, { lookup: 'lookup__points_1' })).body.error).toBe('not_allowed');
  });

  it('stops after five wrong codes and three emails', async () => {
    const id = await makeAgent();
    await call('POST', `/agents/${id}/publish`);
    const agent = await liveId(id);
    await tool('send_code', agent, { email: 'maya@example.com' });
    const right = emails[0]!.code;
    for (let i = 0; i < 5; i += 1) await tool('check_code', agent, { code: right === '111111' ? '222222' : '111111' });
    expect((await tool('check_code', agent, { code: right })).body.error).toBe('no_code');
    await tool('send_code', agent, { email: 'maya@example.com' });
    await tool('send_code', agent, { email: 'maya@example.com' });
    expect((await tool('send_code', agent, { email: 'maya@example.com' })).body.error).toBe('too_many_codes');
    expect(emails).toHaveLength(3);
  });

  it('asks for a new check when the email changes', async () => {
    const id = await makeAgent();
    await call('POST', `/agents/${id}/publish`);
    const agent = await liveId(id);
    await tool('send_code', agent, { email: 'maya@example.com' });
    await tool('check_code', agent, { code: emails[0]!.code });
    await tool('send_code', agent, { email: 'someone@example.com' });
    expect((await tool('look_up_account', agent, { lookup: 'x' })).body.error).toBe('not_verified');
  });

  it('emails nobody from a test call', async () => {
    const id = await makeAgent();
    await call('POST', `/agents/${id}/tests`);
    const test = (await db.query('select cartesia_test_id from agent.voice_agents where id = $1', [id])).rows[0].cartesia_test_id;
    await tool('send_code', test, { email: 'maya@example.com' });
    expect(emails).toEqual([]);
    expect((await tool('check_code', test, { code: '000000' })).body.result).toContain('verified');
  });
});

describe('after a call', () => {
  async function published() {
    const id = await makeAgent();
    await call('POST', `/agents/${id}/publish`);
    return { id, agent: await liveId(id) };
  }

  it('checks the signature and its age', async () => {
    const { agent } = await published();
    expect((await endCall(agent, {}, 'whsec_d3Jvbmc=')).status).toBe(401);
    const old = { id: 'msg', timestamp: '1000', signature: 'v1,abc=' };
    expect(signedByCartesia(old, '{}', WEBHOOK_SECRET)).toBe(false);
  });

  it('saves the call once and joins turns by the same speaker', async () => {
    const { agent } = await published();
    await endCall(agent, { analysis: null });
    await endCall(agent);
    const { body } = await call('GET', '/calls');
    expect(body.calls).toHaveLength(1);
    expect(body.calls[0]).toMatchObject({ outcome: 'answered', seconds: 90, summary: 'Asked about an order.', from: '+14155550123' });
    const { body: one } = await call('GET', `/calls/${body.calls[0].id}`);
    expect(one.call.transcript.map((line: any) => line.text)).toEqual(['Thanks for calling Acme.', 'Where is my order?', 'Let me check. It ships today.']);
    const audio = await app().request(new URL(one.call.recording_url).pathname + new URL(one.call.recording_url).search);
    expect(await audio.text()).toBe('sound');
    expect((await app().request(`/voice/recordings/${one.call.id}?key=1.x`)).status).toBe(401);
  });

  it('keeps silent calls and tests out of the inbox', async () => {
    const { id, agent } = await published();
    await endCall(agent, { transcript: [{ role: 'assistant', text: 'Hello?' }] });
    await call('POST', `/agents/${id}/tests`);
    const test = (await db.query('select cartesia_test_id from agent.voice_agents where id = $1', [id])).rows[0].cartesia_test_id;
    await endCall(test, { id: 'test-call', telephony_params: null });
    expect(queued).toEqual([]);
  });

  it('puts a message in the inbox once, and asks the team for the missing answer', async () => {
    const { id, agent } = await published();
    await tool('take_message', agent, { name: 'Maya', message: 'Please call back.', unanswered_question: 'Do you ship to Canada?' });
    await endCall(agent);
    const records: VoiceCallRecord[] = [];
    const deps = { db, encryptionKey: ENCRYPTION_KEY, appClientFor: () => ({ addVoiceCall: async (_account: number, record: VoiceCallRecord) => (records.push(record), { conversation_id: 77 }) }) };
    await putCallInInbox(deps, queued[0]!);
    await putCallInInbox(deps, queued[0]!);
    expect(records).toEqual([expect.objectContaining({ caller_name: 'Maya', needs_reply: true, message: { text: 'Please call back.', phone: '+14155550123' } })]);
    expect(await gapsIn(db, teamId, 77)).toEqual([expect.objectContaining({ question: 'Do you ship to Canada?', voiceAgentId: id })]);
  });

  it('gives shared answers to live agents, without publishing other edits', async () => {
    const { id } = await published();
    await edit(id, { instructions: 'Not ready yet.' });
    await saveRun(db, teamId, (await startRun(db, teamId, { usageId: 1, input: {} }))!, [
      { question: 'Return window?', topic: 'Returns', kind: 'found', answer: 'You have 30 days.', asked: 0, money: true, sources: [], options: [] },
      { question: 'Gift cards?', topic: 'Gifts', kind: 'missing', answer: '', asked: 0, money: false, sources: [], options: [] },
    ]);
    await makeAgent();
    sent = [];
    await refreshAnswers(voice, teamId);
    const patches = sent.filter(request => request.what.startsWith('PATCH /v1/agents/'));
    expect(patches).toHaveLength(1);
    expect(patches[0]!.body.config.instructions).toContain('You have 30 days.');
    expect(patches[0]!.body.config.instructions).not.toContain('Gift cards?');
    expect(patches[0]!.body.config.instructions).not.toContain('Not ready yet.');

    await edit(id, { shared_answers: false });
    await call('POST', `/agents/${id}/publish`);
    sent = [];
    await refreshAnswers(voice, teamId);
    expect(sent).toEqual([]);
  });

  it('teaches a live agent one answer without publishing its other edits', async () => {
    const { id } = await published();
    await edit(id, { instructions: 'Not ready yet.' });
    expect((await call('POST', '/teach', { title: 'Shipping to Canada', body: 'Yes, in 5 days.', voice_agent_ids: [id] })).status).toBe(204);
    const pushed = sent.filter(request => request.what.startsWith('PATCH /v1/agents/')).at(-1)?.body.config.instructions;
    expect(pushed).toContain('Yes, in 5 days.');
    expect(pushed).not.toContain('Not ready yet.');
    const { body } = await call('GET', `/agents/${id}`);
    expect(body.draft).toMatchObject({ instructions: 'Not ready yet.', content: [{ title: 'Shipping to Canada' }] });
  });

  it('keeps every answer when the team teaches several at once, and edits saved meanwhile', async () => {
    const { id } = await published();
    const teach = (title: string) => call('POST', '/teach', { title, body: 'Yes.', voice_agent_ids: [id] });
    // The draft is saved while Cartesia is still answering the first push.
    const saveDraft = async () => {
      await db.query(`update agent.voice_agents set draft = jsonb_set(draft, '{instructions}', '"New wording."') where id = $1`, [id]);
      return Response.json({ id: await liveId(id) });
    };
    answers[`PATCH /v1/agents/${await liveId(id)}`] = saveDraft as unknown as () => Response;
    await Promise.all([teach('One'), teach('Two')]);
    const { rows } = await db.query('select draft, live from agent.voice_agents where id = $1', [id]);
    for (const copy of [rows[0].draft, rows[0].live]) expect(copy.content.map((item: { title: string }) => item.title)).toEqual(expect.arrayContaining(['One', 'Two']));
    expect(rows[0].draft.instructions).toBe('New wording.');
  });

  it('never puts an old version back when answers refresh during a publish', async () => {
    const { id } = await published();
    await edit(id, { instructions: 'Brand new.' });
    sent = [];
    const publish = call('POST', `/agents/${id}/publish`);
    while (!sent.some(request => request.what.startsWith('PATCH /v1/agents/'))) await new Promise(resolve => setTimeout(resolve, 1));
    await Promise.all([publish, refreshAnswers(voice, teamId)]);
    const pushed = sent.filter(request => request.what.startsWith('PATCH /v1/agents/'));
    expect(pushed.length).toBeGreaterThan(1);
    for (const request of pushed) expect(request.body.config.instructions).toContain('Brand new.');
  });

  it('finishes when more test calls start at once than there are database connections', async () => {
    const { id } = await published();
    const calls = await Promise.all(Array.from({ length: 14 }, () => call('POST', `/agents/${id}/tests`)));
    expect(calls.map(({ status }) => status)).toEqual(Array(14).fill(201));
  }, 20_000);

  it("keeps a caller's question when saving it fails the first time", async () => {
    const { agent } = await published();
    await tool('take_message', agent, { name: 'Maya', message: 'Do you ship to Canada?', unanswered_question: 'Shipping to Canada?' });
    await endCall(agent);
    const inbox = () => ({ addVoiceCall: async () => ({ conversation_id: 77 }) }) as never;
    await db.query("alter table agent.gaps add constraint no_gaps check (false) not valid");
    await expect(putCallInInbox({ db, encryptionKey: ENCRYPTION_KEY, appClientFor: inbox }, queued[0]!)).rejects.toThrow();
    await db.query('alter table agent.gaps drop constraint no_gaps');
    await putCallInInbox({ db, encryptionKey: ENCRYPTION_KEY, appClientFor: inbox }, queued[0]!);
    expect((await db.query('select question from agent.gaps')).rows).toHaveLength(1);
  });
});

describe('A plan', () => {
  const HOUR = 60 * 60_000;
  const at = (offset: number) => new Date(Date.now() + offset).toISOString();
  const plan = (change: Record<string, unknown> = {}) =>
    app().request('/internal/accounts/1/plan', internalCall('PUT', { ai_budget_usd: 40, staff_uses: 300, voice: true, ...change }));
  const updates = async (id: number) => requests(`PATCH /v1/agents/${await liveId(id)}`);

  it('has voice, without the account being listed', async () => {
    voice.accounts = [];
    expect((await call('GET', '')).body.status).toBe('not_enabled');
    await plan();
    expect((await call('GET', '')).body).toMatchObject({ status: 'ready', limited: false });
    await plan({ voice: false });
    expect((await call('GET', '')).body.status).toBe('not_enabled');
  });

  it('takes messages once its credits are used up, and answers again when they come back', async () => {
    const id = await makeAgent({
      transfers: [{ id: 'tom1', name: 'Tom', number: '+14155550100', when: 'Heating is off' }],
      content: Array.from({ length: 6 }, (_, i) => ({ id: `item-${i}`, title: `Topic ${i}`, body: 'x'.repeat(4000) })),
    });
    await call('POST', `/agents/${id}/publish`);
    await edit(id, { instructions: 'Not ready yet.' });
    await sweepCallLimits(voice);
    expect(await updates(id)).toHaveLength(0);

    await plan({ calls_limited_from: at(-HOUR), calls_limited_until: at(HOUR) });
    expect((await call('GET', '')).body.limited).toBe(true);
    await sweepCallLimits(voice);
    await sweepCallLimits(voice);
    const [limited, ...again] = await updates(id);
    expect(again).toHaveLength(0);
    expect(limited!.body.config.instructions).toContain('you can only take messages and put callers through');
    expect(limited!.body.config.instructions).not.toContain('Not ready yet.');
    expect(limited!.body.config.tools).toHaveLength(1);
    expect(limited!.body.config.knowledge_base_documents).toEqual([]);
    expect(limited!.body.config.system_tools.transfer_to_number.transfers).toHaveLength(1);

    // The end passes on its own. The documents were kept, so nothing is made again.
    await db.query("update agent.teams set calls_limited_until = now() - interval '1 minute'");
    const documents = requests('POST /agents/documents').length;
    await sweepCallLimits(voice);
    const back = (await updates(id)).at(-1)!;
    expect(back.body.config.instructions).not.toContain('Only for now');
    expect(back.body.config.knowledge_base_documents).toHaveLength(1);
    expect(requests('POST /agents/documents')).toHaveLength(documents);
  });

  it('limits an agent published after the credits ran out, and leaves test calls alone', async () => {
    const id = await makeAgent();
    await plan({ calls_limited_from: at(-HOUR) });
    await call('POST', `/agents/${id}/publish`);
    await call('POST', `/agents/${id}/tests`);
    const [live, test] = requests('POST /v1/agents').map(request => request.body.config.instructions as string);
    expect(live).toContain('you can only take messages.');
    expect(test).not.toContain('Only for now');
  });

  it('tries again when Cartesia could not take the change', async () => {
    const id = await makeAgent();
    await call('POST', `/agents/${id}/publish`);
    const what = `PATCH /v1/agents/${await liveId(id)}`;
    await plan({ calls_limited_from: at(-HOUR) });
    answers[what] = () => Response.json({ message: 'Busy.' }, { status: 500 });
    await sweepCallLimits(voice);
    delete answers[what];
    await sweepCallLimits(voice);
    await sweepCallLimits(voice);
    expect(requests(what)).toHaveLength(2);
  });
});
