import { z } from 'zod';
import type { Db } from './db.js';

// How Magpie behaves on one channel, beyond Off, Draft or Auto. The names match the columns and the app's API.

export const AUDIENCES = ['everyone', 'signed_in', 'visitors'] as const;
export type Audience = (typeof AUDIENCES)[number];

// Against the hours the team set for that channel in the app.
export const HOURS = ['anytime', 'business_hours', 'after_hours'] as const;
export type Hours = (typeof HOURS)[number];

const MAX_CUSTOMER_MESSAGE = 500;
const customerMessage = (name: string) => z.string().trim().max(MAX_CUSTOMER_MESSAGE, `The ${name} can be ${MAX_CUSTOMER_MESSAGE} characters at most.`);

export const ChannelRulesBody = z
  .object({
    audience: z.enum(AUDIENCES),
    // After this many answers of its own in one conversation, a customer who still writes goes to a person.
    max_replies: z.number().int().min(2, 'Magpie can answer 2 to 10 times.').max(10, 'Magpie can answer 2 to 10 times.'),
    // When the customer goes quiet after Magpie's answer: leave the chat, or decide whether it's solved.
    quiet_action: z.enum(['off', 'review']),
    quiet_minutes: z.number().int().min(10, 'Wait at least 10 minutes.').max(1440, 'Wait 24 hours at most.'),
    // Sent before Magpie closes a chat. Nothing is sent when it's empty.
    quiet_message: customerMessage('closing message'),
    hours: z.enum(HOURS),
    // What the customer reads when Magpie hands them to a person, in place of Magpie's own words. Empty keeps those.
    handoff_message: customerMessage('hand-off message'),
    // The next two are the app's to act on: whether the channel's greeting and "we're away" wait while Magpie answers,
    // and whether website chat says an answer came from AI.
    hold_templates: z.boolean(),
    ai_label: z.boolean(),
    // Website chat lists the pages an answer came from.
    show_sources: z.boolean(),
    // Whether Magpie looks at pictures and listens to voice notes. Without them, those go to a person.
    read_pictures: z.boolean(),
    read_voice_notes: z.boolean(),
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
  hours: 'anytime',
  handoff_message: '',
  hold_templates: false,
  ai_label: false,
  show_sources: false,
  read_pictures: false,
  read_voice_notes: false,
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
