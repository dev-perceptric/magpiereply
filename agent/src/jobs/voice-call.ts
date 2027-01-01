import type { CallInbox, VoiceCallRecord } from '../chatwoot.js';
import { decrypt } from '../crypto.js';
import { inTransaction, type Db } from '../db.js';
import { findTeam } from '../repo.js';
import { findCall } from '../voice/store.js';

// Puts a finished phone call in the team's inbox, as a conversation with the caller. The app makes the conversation
// once for each call, so trying again never adds a second one.

const MAX_LINES = 150;

export async function putCallInInbox(deps: { db: Db; encryptionKey: string; appClientFor: (token: string) => CallInbox }, callId: number): Promise<void> {
  const call = await findCall(deps.db, callId);
  if (!call || call.test || call.conversationId || call.seconds === null) return;
  const team = await findTeam(deps.db, call.teamId);
  if (!team) return;
  const record: VoiceCallRecord = {
    call_id: call.id,
    agent_name: call.agentName ?? '',
    caller: call.from ?? '',
    caller_name: call.message?.name ?? '',
    started_at: call.startedAt.toISOString(),
    seconds: call.seconds,
    summary: call.summary ?? '',
    message: call.message ? { text: call.message.text, phone: call.message.phone } : null,
    // A message or a dropped call waits for a person. The rest is finished.
    needs_reply: call.outcome === 'message' || call.outcome === 'dropped',
    transcript: call.transcript.slice(0, MAX_LINES).map(({ who, text }) => ({ who, text })),
  };
  const { conversation_id: conversationId } = await deps.appClientFor(decrypt(team.botTokenEnc, deps.encryptionKey)).addVoiceCall(team.accountId, record);
  // Both or neither: a call with a conversation isn't tried again, so its question would be lost.
  await inTransaction(deps.db, async db => {
    await db.query('update agent.voice_calls set conversation_id = $2 where id = $1', [call.id, conversationId]);
    if (!call.message?.question) return;
    await db.query(
      `insert into agent.gaps (team_id, conversation_id, question, voice_agent_id) values ($1, $2, $3, $4)
       on conflict (team_id, conversation_id) do nothing`,
      [call.teamId, conversationId, call.message.question, call.agentId],
    );
  });
}
