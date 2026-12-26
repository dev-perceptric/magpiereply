import { z } from 'zod';
import { EMOTIONS, LANGUAGES, LIMITS, MAX, MAX_LANGUAGES, MODELS, REGIONS } from './options.js';

// Everything a team fills in for one voice agent, saved whole as its draft and copied whole when it's published.

// A voice Cartesia describes as made for helping customers.
export const DEFAULT_VOICE = '5f21130c-c643-4e44-8d24-e0a63f32e4e2';

const text = (max: number, what: string) => z.string().trim().max(max, `Keep the ${what} under ${max.toLocaleString('en')} characters.`);
const needed = (max: number, what: string) => text(max, what).min(1, `Add the ${what}.`);
const range = ([low, high]: readonly [number, number], what: string) =>
  z.number().min(low, `${what} goes from ${low} to ${high}.`).max(high, `${what} goes from ${low} to ${high}.`);
const id = z.string().regex(/^[\w-]{4,40}$/);
const unique = <T>(rows: T[], key: (row: T) => string) => new Set(rows.map(key)).size === rows.length;
// When the agent says something before it acts.
const speech = z.enum(['auto', 'force', 'off']);
const tool = { guidance: text(MAX.guidance, 'guidance'), speech };

const LanguageSetting = z.object({
  // "" follows the language itself, else a regional form like es-MX.
  region: z.string(),
  voice: z.string().max(80),
  greeting: text(MAX.greeting, 'greeting'),
});

export const VoiceDraft = z
  .object({
    name: needed(MAX.name, 'name'),
    business: needed(MAX.business, 'business name'),
    job: needed(MAX.job, 'job'),
    timezone: z.string().refine(zone => Intl.supportedValuesOf('timeZone').includes(zone) || zone === 'UTC', 'Pick a time zone from the list.'),
    greeting: needed(MAX.greeting, 'greeting'),
    first_speaker: z.enum(['agent', 'caller']),
    interruptions: z.enum(['auto', 'allow', 'ignore', 'respond_after']),
    notice: z.object({ on: z.boolean(), text: text(MAX.notice, 'recording notice') }),
    voice: z.string().min(1).max(80),
    speed: range(LIMITS.speed, 'Speed'),
    volume: range(LIMITS.volume, 'Volume'),
    // "" lets the meaning of each sentence decide.
    emotion: z.string().refine(emotion => !emotion || EMOTIONS.includes(emotion), 'Pick an emotion from the list.'),
    // "" lets Cartesia pick.
    speech_model: z.string().trim().max(80).regex(/^[\w.-]*$/, 'A speech model name has letters, numbers, dots and dashes, like sonic-3.6.'),
    // The main one first.
    languages: z
      .array(z.string())
      .min(1, 'Pick a language.')
      .max(MAX_LANGUAGES, `Pick up to ${MAX_LANGUAGES - 1} extra languages.`)
      .refine(codes => codes.every(code => LANGUAGES.includes(code)) && unique(codes, code => code), 'Pick each language once, from the list.'),
    language_settings: z
      .record(z.string(), LanguageSetting)
      .refine(
        all => Object.entries(all).every(([code, own]) => LANGUAGES.includes(code) && (!own.region || (REGIONS.includes(own.region) && own.region.startsWith(`${code}-`)))),
        'Pick a region from the list.',
      ),
    reply_length: z.enum(['short', 'normal', 'detailed']),
    instructions: text(MAX.instructions, 'instructions'),
    procedures: z
      .array(
        z.object({
          id,
          name: needed(MAX.procedureName, 'procedure name'),
          when: needed(MAX.procedureWhen, 'procedure trigger'),
          steps: needed(MAX.procedureSteps, 'procedure steps'),
          enabled: z.boolean(),
        }),
      )
      .max(MAX.procedures, `Keep the list to ${MAX.procedures} procedures.`),
    content: z
      .array(z.object({ id, title: needed(MAX.contentTitle, 'title'), body: needed(MAX.contentBody, 'text') }))
      .max(MAX.content, `Keep the list to ${MAX.content} items.`),
    // What the team's content says to common questions, and what the team answered itself. Kept up to date on its own.
    shared_answers: z.boolean(),
    words: z.array(z.string().trim().min(1).max(MAX.word, `Keep each word under ${MAX.word} characters.`)).max(MAX.words, `Keep the list to ${MAX.words} words.`),
    pronunciations: z
      .array(z.object({ word: needed(100, 'word'), say: needed(200, 'pronunciation') }))
      .max(MAX.pronunciations, `Keep the list to ${MAX.pronunciations} pronunciations.`)
      .refine(rows => unique(rows, row => row.word.toLowerCase()), 'A word can have one pronunciation. Remove the repeated one.'),
    statements: z
      .array(z.object({ name: needed(60, 'statement name'), when: needed(MAX.statement, 'condition'), text: needed(MAX.statement, 'statement') }))
      .max(MAX.statements, `An agent can have up to ${MAX.statements} required statements.`),
    // Account lookups from Connectors, once the caller has read back an emailed code.
    account_access: z.boolean(),
    transfers: z
      .array(
        z.object({
          id,
          name: needed(60, 'contact name'),
          number: z.string().trim().regex(/^\+[1-9]\d{6,14}$/, 'Write the phone number with its country code, like +14155550100.'),
          when: needed(MAX.statement, 'condition'),
        }),
      )
      .max(MAX.transfers, `Keep the list to ${MAX.transfers} contacts.`),
    transfer: z.object(tool),
    ending: z.object(tool),
    pause: z.object({ ...tool, on: z.boolean(), seconds: range(LIMITS.pause, 'The maximum wait').int() }),
    keypad: z.object({ ...tool, on: z.boolean() }),
    voicemail: z.object({ ...tool, on: z.boolean(), message: text(MAX.statement, 'voicemail message') }),
    silence: z
      .object({ check_in: range(LIMITS.checkIn, 'The check-in delay').int().nullable(), hang_up: range(LIMITS.hangUp, 'The disconnection delay').int() })
      .refine(silence => silence.check_in === null || silence.check_in < silence.hang_up, 'The disconnection delay needs to be longer than the check-in delay.'),
    noise: z.enum(['off', 'auto', 'max']),
    hearing: z.enum(['auto', 'ink-2', 'ink-preview', 'original']),
    model: z.object({
      id: z.string().refine(model => MODELS.some(known => known.id === model), 'Pick a language model from the list.'),
      temperature: z.number().min(0).max(1).nullable(),
      tokens: range(LIMITS.tokens, 'The response limit').int().nullable(),
      fallback: z.boolean(),
    }),
    prompt_optimization: z.boolean(),
    early_reply: z.boolean(),
  })
  .strict();
export type VoiceDraft = z.infer<typeof VoiceDraft>;

// Where a new agent starts. The team can rewrite all of it.
export const JOBS = {
  support: 'Answer customer questions, look up account details and take a message when a person needs to follow up.',
  reception: 'Answer the main line. Help callers with questions, pass them to the right person and take messages.',
  after_hours: 'Answer when the team has gone home. Take messages, and pass urgent calls on right away.',
  other: 'Help callers with their questions.',
} as const;
export type Job = keyof typeof JOBS;

export function newDraft(start: { name: string; business: string; job: Job; timezone?: string }): VoiceDraft {
  const quiet = { guidance: '', speech: 'auto' as const };
  return {
    name: start.name,
    business: start.business.slice(0, MAX.business),
    job: JOBS[start.job],
    timezone: start.timezone ?? 'UTC',
    greeting: 'Thanks for calling {business}. This is {agent}. How can I help you today?',
    first_speaker: 'agent',
    interruptions: 'auto',
    notice: { on: true, text: '' },
    voice: DEFAULT_VOICE,
    speed: 1,
    volume: 1,
    emotion: '',
    speech_model: '',
    languages: ['en'],
    language_settings: {},
    reply_length: 'short',
    instructions: '',
    procedures: [],
    content: [],
    shared_answers: true,
    words: [],
    pronunciations: [],
    statements: [],
    account_access: false,
    transfers: [],
    transfer: quiet,
    ending: quiet,
    pause: { ...quiet, on: true, seconds: 30 },
    keypad: { ...quiet, on: false },
    voicemail: { ...quiet, on: false, message: 'Hello, this is {agent} from {business}. Please call us back when it suits you.' },
    silence: { check_in: 10, hang_up: 40 },
    noise: 'auto',
    hearing: 'auto',
    model: { id: MODELS[0]!.id, temperature: null, tokens: null, fallback: true },
    prompt_optimization: true,
    early_reply: true,
  };
}

// An agent saved before a setting existed gets that setting's starting value.
export const withDefaults = (saved: Partial<VoiceDraft>): VoiceDraft => ({
  ...newDraft({ name: saved.name ?? '', business: saved.business ?? '', job: 'support' }),
  ...saved,
});
