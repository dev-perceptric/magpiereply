import { z } from 'zod';

// Writes out a customer's voice note with Cartesia. https://docs.cartesia.ai/api-reference/stt/transcribe

const URL = 'https://api.cartesia.ai/stt';
const VERSION = '2026-08-14';
const MODEL = 'ink-whisper';
const TIMEOUT_MS = 60_000;
// Longer ones are written out for the team, and a person answers.
export const MAX_VOICE_NOTE_SECONDS = 300;
// An estimate for the spending limits: Cartesia bills credits, and what a credit costs depends on the plan. Check it
// against the plan's price.
const USD_PER_MINUTE = 0.003;
const SECONDS_PER_MINUTE = 60;

export type Transcribe = (audio: { data: Uint8Array<ArrayBuffer>; type: string }, language: string | null) => Promise<{ text: string; seconds: number }>;

class TranscribeError extends Error {
  constructor(readonly status: number) {
    super(`speech to text failed with ${status}`);
  }
}
// The file itself is the problem, so trying again won't help.
const REFUSED = [400, 413, 415, 422];
export const isRefused = (error: unknown): boolean => error instanceof TranscribeError && REFUSED.includes(error.status);

export const voiceNoteCost = (seconds: number): number => (seconds / SECONDS_PER_MINUTE) * USD_PER_MINUTE;

// Cartesia picks a decoder by the file's ending.
const ENDINGS: Record<string, string> = {
  'audio/mpeg': 'mp3',
  'audio/mp4': 'm4a',
  'audio/x-m4a': 'm4a',
  'video/mp4': 'mp4',
  'audio/wav': 'wav',
  'audio/x-wav': 'wav',
  'audio/vnd.wave': 'wav',
  'audio/flac': 'flac',
  'audio/webm': 'webm',
  'video/webm': 'webm',
};
const DEFAULT_ENDING = 'ogg';

const Answer = z.object({ text: z.string(), duration: z.number().nonnegative().nullish() });

export function createTranscriber(apiKey: string, fetchWith: typeof fetch = fetch): Transcribe {
  return async (audio, language) => {
    const form = new FormData();
    form.set('file', new Blob([audio.data], { type: audio.type }), `voice-note.${ENDINGS[audio.type] ?? DEFAULT_ENDING}`);
    form.set('model', MODEL);
    // Without it, Cartesia assumes English and may translate other languages.
    if (language) form.set('language', language);
    const response = await fetchWith(URL, {
      method: 'POST',
      headers: { authorization: `Bearer ${apiKey}`, 'cartesia-version': VERSION },
      body: form,
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) throw new TranscribeError(response.status);
    const answer = Answer.parse(await response.json());
    return { text: answer.text.trim(), seconds: answer.duration ?? 0 };
  };
}

// "pt-BR" is "pt" to Cartesia. Null when the app doesn't know the customer's language.
export function spokenLanguage(browserLanguage: unknown): string | null {
  const code = typeof browserLanguage === 'string' ? browserLanguage.toLowerCase().split(/[-_]/)[0]! : '';
  return /^[a-z]{2,3}$/.test(code) ? code : null;
}
