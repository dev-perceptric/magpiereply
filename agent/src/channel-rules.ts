import { z } from 'zod';
import type { Db } from './db.js';

// How Magpie behaves on one channel, beyond Off, Draft or Auto. The names match the columns and the app's API.

export const AUDIENCES = ['everyone', 'signed_in', 'visitors'] as const;
export type Audience = (typeof AUDIENCES)[number];

const MAX_CLOSING_MESSAGE = 500;

export const ChannelRulesBody = z
  .object({
    audience: z.enum(AUDIENCES),
    // After this many answers of its own in one conversation, a customer who still writes goes to a person.
    max_replies: z.number().int().min(2, 'Magpie can answer 2 to 10 times.').max(10, 'Magpie can answer 2 to 10 times.'),
    // When the customer goes quiet after Magpie's answer: leave the chat, or decide whether it's solved.
    quiet_action: z.enum(['off', 'review']),
    quiet_minutes: z.number().int().min(10, 'Wait at least 10 minutes.').max(1440, 'Wait 24 hours at most.'),
    // Sent before Magpie closes a chat. Nothing is sent when it's empty.
    quiet_message: z.string().trim().max(MAX_CLOSING_MESSAGE, `The closing message can be ${MAX_CLOSING_MESSAGE} characters at most.`),
  })
  .partial();
export type ChannelRules = Required<z.infer<typeof ChannelRulesBody>>;

const COLUMNS = Object.keys(ChannelRulesBody.shape) as Array<keyof ChannelRules>;
export const RULE_COLUMNS = COLUMNS.join(', ');

// For a job queued before channels had their own settings, and a channel with no row yet.
export const DEFAULT_RULES: ChannelRules = {
  audience: 'everyone',
  max_replies: 2,
  quiet_action: 'off',
  quiet_minutes: 60,
  quiet_message: '',
};

export async function channelRules(db: Db, teamId: number, inboxId: number | null): Promise<ChannelRules> {
  if (inboxId === null) return DEFAULT_RULES;
  const result = await db.query<ChannelRules>(`select ${RULE_COLUMNS} from agent.inbox_settings where team_id = $1 and inbox_id = $2`, [
    teamId,
    inboxId,
  ]);
  return result.rows[0] ?? DEFAULT_RULES;
}

// Saves only what changed. A channel with no row yet is created with mode off.
export async function saveChannelRules(db: Db, teamId: number, inboxId: number, changes: Partial<ChannelRules>): Promise<void> {
  const columns = COLUMNS.filter(column => changes[column] !== undefined);
  if (columns.length === 0) return;
  const values = columns.map((_, index) => `$${index + 3}`);
  await db.query(
    `insert into agent.inbox_settings (team_id, inbox_id, enabled, mode, ${columns.join(', ')}) values ($1, $2, false, 'off', ${values.join(', ')})
     on conflict (team_id, inbox_id) do update set ${columns.map(column => `${column} = excluded.${column}`).join(', ')}`,
    [teamId, inboxId, ...columns.map(column => changes[column])],
  );
}
