import type { PoolClient } from 'pg';
import type { BrainLearned } from '../brain.js';
import { inTransaction, type Db } from '../db.js';
import { pickAsks, type AnswerOption } from './store.js';

// Chats that say something about the content: a question Magpie missed, one a teammate answered, or an answer a
// teammate marked wrong. Each one is read once and joins the question it's about on the Answers page.

export type GapSource = 'magpie' | 'person' | 'wrong';
export interface ChatToLearn {
  id: number;
  teamId: number;
  conversationId: number;
  source: GapSource;
  question: string;
  answer: string | null;
  wrongReply: string | null;
  suggestedBy: string | null;
  // It came from a phone call, where the caller's question is already clear.
  fromCall: boolean;
}

// The brain compares with this many questions at most.
const MAX_KNOWN = 300;
// With this many waiting for a person, new questions are left out. Counts of the listed ones still go up.
export const MAX_WAITING = 100;
const MAX_OPTIONS = 3;

// Takes the chats that are due. A taken chat comes due again later, so a worker that stops halfway loses nothing.
export async function takeChatsToLearn(db: Db, options: { limit: number; retryMinutes: number }): Promise<ChatToLearn[]> {
  const result = await db.query<{
    id: string;
    team_id: string;
    conversation_id: string;
    source: GapSource;
    question: string;
    answer: string | null;
    wrong_reply: string | null;
    suggested_by: string | null;
    voice_agent_id: string | null;
  }>(
    `update agent.gaps set learn_at = now() + make_interval(mins => $2)
     where id in (select id from agent.gaps where learn_at <= now() and status = 'open' order by learn_at limit $1 for update skip locked)
     returning id, team_id, conversation_id, source, question, answer, wrong_reply, suggested_by, voice_agent_id`,
    [options.limit, options.retryMinutes],
  );
  return result.rows.map(row => ({
    id: Number(row.id),
    teamId: Number(row.team_id),
    conversationId: Number(row.conversation_id),
    source: row.source,
    question: row.question,
    answer: row.answer,
    wrongReply: row.wrong_reply,
    suggestedBy: row.suggested_by,
    fromCall: row.voice_agent_id !== null,
  }));
}

export async function learnLater(db: Db, ids: number[], hours: number): Promise<void> {
  await db.query('update agent.gaps set learn_at = now() + make_interval(hours => $2) where id = any($1::bigint[])', [ids, hours]);
}

// A chat with no question in it. One a teammate answered was only kept for this, so it's done.
export async function nothingToLearn(db: Db | PoolClient, ids: number[]): Promise<void> {
  await db.query(
    `update agent.gaps set learn_at = null, status = case when source = 'person' then 'dismissed' else status end,
       answer = case when source = 'person' then null else answer end
     where id = any($1::bigint[])`,
    [ids],
  );
}

export async function knownQuestions(db: Db, teamId: number): Promise<Array<{ id: number; question: string }>> {
  const result = await db.query<{ id: string; question: string }>(
    'select id, question from agent.answers where team_id = $1 order by asked desc, id desc limit $2',
    [teamId, MAX_KNOWN],
  );
  return result.rows.map(row => ({ id: Number(row.id), question: row.question }));
}

// Puts each chat's question on the list and returns the new ones, so the content can be checked for an answer.
export async function saveLearned(db: Db, teamId: number, chats: ChatToLearn[], learned: BrainLearned[]): Promise<Array<{ question: string; topic: string }>> {
  return inTransaction(db, async client => {
    const waiting = await client.query<{ count: number }>(
      "select count(*)::int as count from agent.answers where team_id = $1 and kind in ('conflict', 'missing')",
      [teamId],
    );
    const isFull = waiting.rows[0]!.count >= MAX_WAITING;
    const added: Array<{ question: string; topic: string }> = [];
    const groups = new Map<string, number>();

    for (const chat of chats) {
      const found = learned.find(item => item.id === chat.id);
      // What a teammate marked wrong always reaches the list, even when the question was hard to read.
      const fallback = chat.source === 'wrong' && chat.question ? { question: chat.question.slice(0, 500), topic: 'Other', money: false, live: false } : null;
      const isNew = found?.known_id == null && Boolean(found?.group ?? fallback);
      let answerId = found?.known_id ?? (found?.group ? groups.get(found.group) : undefined) ?? null;
      if (isNew && answerId === null && (!isFull || chat.source === 'wrong')) {
        const { question, topic, money, live } = found?.group ? { question: found.question!, topic: found.topic!, money: found.money!, live: found.live! } : fallback!;
        const same = await client.query<{ id: string }>('select id from agent.answers where team_id = $1 and lower(question) = lower($2)', [teamId, question]);
        if (same.rows[0]) {
          answerId = Number(same.rows[0].id);
        } else {
          const inserted = await client.query<{ id: string }>(
            'insert into agent.answers (team_id, question, topic, kind, money) values ($1, $2, $3, $4, $5) returning id',
            [teamId, question, topic, live ? 'live' : 'missing', money],
          );
          answerId = Number(inserted.rows[0]!.id);
          if (!live && chat.source !== 'wrong') added.push({ question, topic });
        }
        if (found?.group) groups.set(found.group, answerId);
      }
      if (answerId === null) {
        await nothingToLearn(client, [chat.id]);
        continue;
      }
      await joinQuestion(client, teamId, chat, answerId, chat.suggestedBy ? chat.answer : found?.team_answer || null);
    }
    await pickAsks(client, teamId);
    return added;
  });
}

async function joinQuestion(client: PoolClient, teamId: number, chat: ChatToLearn, answerId: number, teamAnswer: string | null): Promise<void> {
  // Locked, and checked again: a search or an admin may have changed the list while the brain was reading.
  const found = await client.query<{ kind: string; options: AnswerOption[] }>('select kind, options from agent.answers where id = $1 and team_id = $2 for update', [
    answerId,
    teamId,
  ]);
  const row = found.rows[0];
  // It's gone, so the chat stays due and is read again.
  if (!row) return;
  // The chat's own words aren't needed any more for one a teammate answered.
  await client.query("update agent.gaps set answer_id = $2, learn_at = null, answer = case when source = 'person' then null else answer end where id = $1", [chat.id, answerId]);
  await client.query(
    'update agent.answers set asked = greatest(asked, (select count(*) from agent.gaps where answer_id = $1)), updated_at = now() where id = $1',
    [answerId],
  );
  if (chat.source === 'wrong' && row.kind !== 'live') {
    await client.query("update agent.answers set kind = 'missing', wrong = true, ask = true where id = $1", [answerId]);
    row.kind = 'missing';
  }
  const isOpen = ['missing', 'conflict', 'skipped'].includes(row.kind);
  if (!isOpen || !teamAnswer || row.options.length >= MAX_OPTIONS || row.options.some(option => option.answer === teamAnswer)) return;
  const option: AnswerOption = { answer: teamAnswer.slice(0, 1000), title: chat.suggestedBy ?? '', url: null, conversation_id: chat.conversationId };
  await client.query('update agent.answers set options = options || $2::jsonb where id = $1', [answerId, JSON.stringify([option])]);
}
