import type { Db } from './db.js';

// When to look at a chat whose customer went quiet after Magpie's own answer.

export async function scheduleQuietCheck(
  db: Db,
  chat: { teamId: number; conversationId: number; inboxId: number; minutes: number },
): Promise<void> {
  await db.query(
    `update agent.conversations set inbox_id = $3, quiet_check_at = now() + make_interval(mins => $4)
     where team_id = $1 and conversation_id = $2`,
    [chat.teamId, chat.conversationId, chat.inboxId, chat.minutes],
  );
}

export async function clearQuietCheck(db: Db, teamId: number, conversationId: number): Promise<void> {
  await db.query('update agent.conversations set quiet_check_at = null where team_id = $1 and conversation_id = $2', [teamId, conversationId]);
}

export interface QuietChat {
  teamId: number;
  conversationId: number;
  inboxId: number;
}

// Takes the chats that are due. A claimed chat comes due again later, so a worker that stops halfway leaves nothing
// behind. Chats on channels that no longer want the check are dropped.
export async function claimQuietChats(db: Db, options: { limit: number; retryMinutes: number }): Promise<QuietChat[]> {
  const wanted = `exists (
    select 1 from agent.inbox_settings s join agent.teams t on t.id = s.team_id
     where s.team_id = c.team_id and s.inbox_id = c.inbox_id and s.enabled and s.mode = 'auto' and s.quiet_action = 'review' and t.mode <> 'off')`;
  await db.query(`update agent.conversations c set quiet_check_at = null where c.quiet_check_at <= now() and not ${wanted}`);
  const result = await db.query<{ team_id: string; conversation_id: string; inbox_id: string }>(
    `update agent.conversations set quiet_check_at = now() + make_interval(mins => $2)
     where (team_id, conversation_id) in (
       select c.team_id, c.conversation_id from agent.conversations c
        where c.quiet_check_at <= now() order by c.quiet_check_at limit $1 for update skip locked)
     returning team_id, conversation_id, inbox_id`,
    [options.limit, options.retryMinutes],
  );
  return result.rows.map(row => ({ teamId: Number(row.team_id), conversationId: Number(row.conversation_id), inboxId: Number(row.inbox_id) }));
}
