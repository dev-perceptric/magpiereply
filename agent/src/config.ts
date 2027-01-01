import { z } from 'zod';

// Every setting the service needs, read once at start. A missing or invalid value stops the
// process with a clear message instead of failing later on the first request.
const ConfigSchema = z.object({
  DATABASE_URL: z.string().url(),
  PORT: z.coerce.number().int().positive().default(8080),
  // Where the MagpieReply app's API lives, for example https://app.magpiereply.com
  APP_URL: z.string().url(),
  // Where people reach the app, for help center links in answers and the side panel's frame check.
  // Defaults to APP_URL, which is right whenever the app's API address is also its public one.
  APP_PUBLIC_URL: z.string().url().optional(),
  // This service's own public address, used in the webhook URL given to the app.
  PUBLIC_URL: z.string().url(),
  // 32 random bytes, base64. Encrypts bot keys and signing secrets at rest.
  ENCRYPTION_KEY: z
    .string()
    .refine(value => Buffer.from(value, 'base64').length === 32, 'must be 32 bytes, base64-encoded'),
  // Seconds to wait after a customer message before answering, so a burst becomes one turn.
  TURN_DELAY_SECONDS: z.coerce.number().int().min(0).default(4),
  // Shared with the app, for its Settings → AI agent page (src/internal.ts). Without it those routes are off.
  INTERNAL_API_KEY: z.string().min(32).optional(),
  // "on" lets people sign in to the MCP server from their AI app (src/mcp/oauth.ts). The app needs MAGPIE_MCP_URL for it.
  MCP_OAUTH: z.enum(['on', 'off']).default('off'),
  // The brain (brain/ in this repo). Without it, turns only post a "received" note, as in week 1.
  BRAIN_URL: z.string().url().optional(),
  BRAIN_API_KEY: z.string().min(20).optional(),
  // "on" once the app can send email (SMTP is set): Magpie may then offer customers a verification code.
  VERIFICATION_EMAILS: z.enum(['on', 'off']).default('off'),
  // The reader (brain/magpie_reader): websites and files. Without it, Magpie knows only the help center.
  READER_URL: z.string().url().optional(),
  READER_API_KEY: z.string().min(20).optional(),
  // Phone calls and written-out voice notes. Without the key, voice agents show as not set up and voice notes go to a person.
  CARTESIA_API_KEY: z.string().min(20).optional(),
  // Every account with a plan has voice, because its credits cover the calls. These accounts get it without one: "all",
  // or ids like "1,42". Nothing limits their calls, so it starts with none.
  VOICE_ACCOUNTS: z
    .string()
    .regex(/^(all|\d+(\s*,\s*\d+)*)?$/, 'must be "all" or account ids like "1,42"')
    .default('')
    .transform(value => (value === 'all' ? ('all' as const) : value.split(',').filter(Boolean).map(Number))),
}).refine(config => Boolean(config.BRAIN_URL) === Boolean(config.BRAIN_API_KEY), {
  message: 'set BRAIN_URL and BRAIN_API_KEY together',
  path: ['BRAIN_URL'],
}).refine(config => Boolean(config.READER_URL) === Boolean(config.READER_API_KEY), {
  message: 'set READER_URL and READER_API_KEY together',
  path: ['READER_URL'],
}).refine(config => config.MCP_OAUTH === 'off' || Boolean(config.INTERNAL_API_KEY), {
  message: 'set it when MCP_OAUTH is on',
  path: ['INTERNAL_API_KEY'],
});

export type Config = z.infer<typeof ConfigSchema>;

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const parsed = ConfigSchema.safeParse(env);
  if (!parsed.success) {
    const problems = parsed.error.issues.map(issue => `${issue.path.join('.')}: ${issue.message}`);
    throw new Error(`Invalid configuration:\n${problems.join('\n')}`);
  }
  return parsed.data;
}
