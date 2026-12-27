import { createHash, createHmac, randomInt, timingSafeEqual } from 'node:crypto';
import { z } from 'zod';
import { decrypt } from '../crypto.js';
import type { Db } from '../db.js';
import { runLookup } from '../lookups/index.js';
import { findTeam } from '../repo.js';
import type { VoiceDeps } from './publisher.js';
import { findByCartesiaId, type CallMessage, type Outcome, type TranscriptTurn, type VoiceAgent } from './store.js';
import type { ToolName } from './tools.js';

// What happens during a call (the agent's tools) and right after it (Cartesia's call-ended event).

const CODE_MINUTES = 10;
const MAX_ATTEMPTS = 5;
// Codes one call can ask for, so nobody uses an agent to flood an inbox.
const MAX_CODES = 3;
// Test calls email nobody. This code works on them instead.
export const TEST_CODE = '000000';

const said = (max: number) => z.string().trim().max(max).nullish().transform(value => value ?? '');
export const ToolRequest = z.object({ cartesia_agent_id: z.string().min(1).max(100), call_id: z.string().min(1).max(100), caller: said(40) });
const MessageInput = z.object({ name: said(100), phone: said(40), message: z.string().trim().min(1).max(2000), unanswered_question: said(1000) });
const EmailInput = z.object({ email: z.email().max(254) });

// What the agent reads back from a tool: a result, or what to say when there isn't one.
export type ToolAnswer = Record<string, unknown> & ({ result: string } | { error?: string; say: string });
const refused = (error: string, say: string): ToolAnswer => ({ error, say });

interface CallState {
  id: number;
  verified_email: string | null;
  check_sent: number;
}

// The call's row, made by whichever comes first: a tool, a test session or the call-ended event.
export async function openCall(db: Db, call: { agent: VoiceAgent; test: boolean; cartesiaCallId: string; from?: string }): Promise<CallState> {
  const result = await db.query<{ id: string; verified_email: string | null; check_sent: number }>(
    `insert into agent.voice_calls (team_id, voice_agent_id, cartesia_call_id, test, from_number) values ($1, $2, $3, $4, nullif($5, ''))
     on conflict (cartesia_call_id) do update set from_number = coalesce(agent.voice_calls.from_number, excluded.from_number)
     where agent.voice_calls.voice_agent_id = excluded.voice_agent_id
     returning id, verified_email, check_sent`,
    [call.agent.teamId, call.agent.id, call.cartesiaCallId, call.test, call.from ?? ''],
  );
  const row = result.rows[0];
  if (!row) throw new Error('That call belongs to another agent.');
  return { ...row, id: Number(row.id) };
}

const hashCode = (callId: number, code: string): string => createHash('sha256').update(`voice:${callId}:${code}`).digest('hex');

async function sendCode(deps: VoiceDeps, agent: VoiceAgent, call: CallState, test: boolean, input: unknown): Promise<ToolAnswer> {
  const parsed = EmailInput.safeParse(input);
  if (!parsed.success) return refused('bad_email', 'Say that email address didn’t look right, and ask for it again.');
  const email = parsed.data.email.toLowerCase();
  const code = test ? TEST_CODE : String(randomInt(0, 1_000_000)).padStart(6, '0');
  const team = await findTeam(deps.db, agent.teamId);
  const canSend = test || (deps.verificationEmails && deps.appClientFor && team);
  if (!canSend) return refused('email_off', 'Say you can’t check accounts on this line right now, and offer to take a message.');
  const saved = await deps.db.query(
    `update agent.voice_calls set check_email = $2, check_hash = $3, check_expires_at = now() + make_interval(mins => $4::int),
       check_attempts = 0, check_sent = check_sent + 1, verified_email = null
     where id = $1 and check_sent < $5`,
    [call.id, email, hashCode(call.id, code), CODE_MINUTES, MAX_CODES],
  );
  if (!saved.rowCount) return refused('too_many_codes', 'Say you can’t send another code on this call, and offer to take a message.');
  if (test) return { result: `This is a test call, so no email was sent. Say you sent it. The code that works is ${TEST_CODE}.` };
  await deps.appClientFor!(decrypt(team!.botTokenEnc, deps.encryptionKey)).sendVerificationEmail(team!.accountId, email, code);
  return { result: 'The code is on its way. Ask the caller to read you the 6 digits. It can take a minute, and may be in their spam folder.' };
}

async function checkCode(deps: VoiceDeps, call: CallState, input: Record<string, unknown>): Promise<ToolAnswer> {
  const code = String(input.code ?? '').replace(/\D/g, '');
  // Counted before it's compared, so many tries at once still use up the attempts.
  const tried = await deps.db.query<{ check_hash: string }>(
    `update agent.voice_calls set check_attempts = check_attempts + 1
     where id = $1 and check_hash is not null and check_expires_at > now() and check_attempts < $2 returning check_hash`,
    [call.id, MAX_ATTEMPTS],
  );
  const row = tried.rows[0];
  if (!row) return refused('no_code', 'Say that code no longer works, and offer to send a new one.');
  if (row.check_hash !== hashCode(call.id, code)) return refused('wrong_code', 'Say that code didn’t match, and ask them to read it again.');
  await deps.db.query('update agent.voice_calls set verified_email = check_email, check_hash = null where id = $1', [call.id]);
  return { result: 'The caller is verified. You can use look_up_account now.' };
}

// Runs one tool for a live or test call.
export async function runTool(deps: VoiceDeps, tool: ToolName, body: Record<string, unknown>): Promise<ToolAnswer | null> {
  const request = ToolRequest.safeParse(body);
  if (!request.success) return null;
  const found = await findByCartesiaId(deps.db, request.data.cartesia_agent_id);
  if (!found) return null;
  const { agent, test } = found;
  const call = await openCall(deps.db, { agent, test, cartesiaCallId: request.data.call_id, from: request.data.caller });

  switch (tool) {
    case 'take_message': {
      const input = MessageInput.safeParse(body);
      if (!input.success) return refused('no_message', 'Ask what the message is.');
      const message: CallMessage = { name: input.data.name, phone: input.data.phone || request.data.caller, text: input.data.message, question: input.data.unanswered_question };
      await deps.db.query('update agent.voice_calls set message = $2 where id = $1', [call.id, JSON.stringify(message)]);
      return { result: test ? 'This is a test call, so nobody was told. Say the message is saved.' : 'Saved. The team will follow up.' };
    }
    case 'send_code':
      return sendCode(deps, agent, call, test, body);
    case 'check_code':
      return checkCode(deps, call, body);
    case 'look_up_account': {
      if (!call.verified_email) return refused('not_verified', 'The caller isn’t verified. Use send_code and check_code first.');
      if (!deps.apps) return refused('lookup_failed', 'Say you can’t see that right now, and offer to take a message.');
      return { ...(await runLookup(deps.apps, { teamId: agent.teamId, email: call.verified_email, use: 'call' }, String(body.lookup ?? ''))) };
    }
  }
}

const TOLERANCE_SECONDS = 300;

// The Standard Webhooks signature, so nobody else can add calls. Old messages are refused, because they could be replays.
export function signedByCartesia(headers: { id?: string; timestamp?: string; signature?: string }, body: string, secret: string, now = Date.now()): boolean {
  const { id, timestamp, signature } = headers;
  if (!id || !timestamp || !signature || !(Math.abs(now / 1000 - Number(timestamp)) <= TOLERANCE_SECONDS)) return false;
  const expected = createHmac('sha256', Buffer.from(secret.replace(/^whsec_/, ''), 'base64')).update(`${id}.${timestamp}.${body}`).digest();
  // There can be several while a key is being replaced, like "v1,abc= v1,def=".
  return signature.split(' ').some(part => {
    const [version, value = ''] = part.split(',');
    const given = Buffer.from(value, 'base64');
    return version === 'v1' && given.length === expected.length && timingSafeEqual(given, expected);
  });
}

export const CallEnded = z.object({
  type: z.literal('call_ended'),
  data: z.object({
    id: z.string(),
    agent_id: z.string(),
    status: z.string().nullish(),
    start_time: z.coerce.date().nullish().catch(null),
    end_time: z.coerce.date().nullish().catch(null),
    transcript: z
      .array(
        z.object({
          role: z.string(),
          text: z.string().nullish(),
          start_timestamp: z.number().nullish(),
          tool_calls: z.array(z.object({ name: z.string().nullish() })).nullish(),
        }),
      )
      .nullish(),
    telephony_params: z.object({ from: z.string().nullish(), to: z.string().nullish() }).nullish(),
    analysis: z.object({ summary: z.string().nullish() }).nullish(),
    zdr_enabled: z.boolean().nullish(),
  }),
});
type EndedCall = z.infer<typeof CallEnded>['data'];

// Turns by the same speaker right after each other read as one.
function transcriptOf(turns: NonNullable<EndedCall['transcript']>): TranscriptTurn[] {
  const lines: TranscriptTurn[] = [];
  for (const turn of turns) {
    const text = turn.text?.trim();
    if (!text || (turn.role !== 'user' && turn.role !== 'assistant')) continue;
    const who = turn.role === 'user' ? 'caller' : 'agent';
    const last = lines.at(-1);
    if (last?.who === who) last.text = `${last.text} ${text}`;
    else lines.push({ who, text, at: Math.round(turn.start_timestamp ?? 0) });
  }
  return lines;
}

function outcomeOf(call: EndedCall, transcript: TranscriptTurn[], message: CallMessage | null): Outcome {
  if (message) return 'message';
  if (call.transcript?.some(turn => turn.tool_calls?.some(used => used.name === 'transfer_to_number'))) return 'transferred';
  if (!transcript.some(turn => turn.who === 'caller')) return 'silent';
  return call.status === 'failed' ? 'dropped' : 'answered';
}

// Saves a finished call. Cartesia sends it again until we answer, and a later copy can have the summary the first
// one didn't, so saving twice is fine. Returns the call to put in the inbox, or null for a test or an empty call.
export async function saveEndedCall(db: Db, call: EndedCall): Promise<number | null> {
  const found = await findByCartesiaId(db, call.agent_id);
  if (!found) return null;
  const { id } = await openCall(db, { ...found, cartesiaCallId: call.id, from: call.telephony_params?.from ?? '' });
  const message = (await db.query<{ message: CallMessage | null }>('select message from agent.voice_calls where id = $1', [id])).rows[0]?.message ?? null;
  const transcript = transcriptOf(call.transcript ?? []);
  const outcome = outcomeOf(call, transcript, message);
  const started = call.start_time ?? new Date();
  const seconds = Math.max(0, Math.round(((call.end_time ?? started).getTime() - started.getTime()) / 1000));
  await db.query(
    `update agent.voice_calls set started_at = $2, seconds = $3, outcome = $4, summary = coalesce($5, summary), transcript = $6, recorded = $7,
       to_number = $8, check_hash = null where id = $1`,
    [id, started, seconds, outcome, call.analysis?.summary?.trim() || null, JSON.stringify(transcript), outcome !== 'silent' && !call.zdr_enabled, call.telephony_params?.to ?? null],
  );
  return found.test || outcome === 'silent' ? null : id;
}
