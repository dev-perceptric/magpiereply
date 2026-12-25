import type { CartesiaClient, CartesiaVoice } from './cartesia.js';

// The voice library: every public Cartesia voice, in the shape the dashboard's picker needs.

export interface Voice {
  id: string;
  name: string;
  tagline: string;
  description: string;
  gender: 'female' | 'male' | 'neutral' | '';
  // The language it was recorded in, then every other one it has an accent for.
  languages: string[];
  country: string;
  accent: string;
  recommended: boolean;
}

// Cartesia describes each of these as made for answering calls or helping customers. Listed first, in this order.
const RECOMMENDED = [
  '5f21130c-c643-4e44-8d24-e0a63f32e4e2', // Linnea
  'c894559e-d529-4d70-a6fb-3330ecf7ef6b', // Iris
  '9626c31c-bec5-4cca-baa8-f8ba9e84c8bc', // Jacqueline
  'a5136bf9-224c-4d76-b823-52bd5efcffcc', // Jameson
  'db6b0ed5-d5d3-463d-ae85-518a07d3c2b4', // Skylar
  '86faee7e-bf54-4293-bd90-076138544609', // Paige
  '4df027cb-2920-4a1f-8c34-f21529d5c3fe', // Carson
  '02a924f6-bb49-4177-8fbb-52238c5056d6', // Maeve
  'b6818e33-e03d-4cc1-84fa-5774709ee8ab', // Giselle
  '533b2990-5b82-45a4-b9f2-367776972ca6', // Reed
  'c46cf1f6-49a1-4d67-9a57-ff859a4046d3', // Cora, British
  '12e85709-099c-480a-ba3e-875c41a9611a', // Arlo, Australian
  'b4b8e2af-6139-466e-a93a-30c20d2e1fc5', // Fernanda, Spanish
  'b0689631-eee7-4a6c-bb86-195f1d267c2e', // Emilio, Spanish
  '3c1c7da2-8f3f-4966-a76d-1f5e484865b5', // Gonzalo, Spanish
];
const place = new Map(RECOMMENDED.map((id, i) => [id, i]));

const GENDERS: Record<string, Voice['gender']> = { feminine: 'female', masculine: 'male', gender_neutral: 'neutral' };
// "es-MX" and "es_MX" -> "es"
const base = (locale: string): string => locale.split(/[-_]/)[0] ?? locale;
// "southern-us" -> "Southern US"
const accentName = (accent: string): string =>
  accent
    .split(/[-_]/)
    .map(word => (/^(us|uk|nyc)$/i.test(word) ? word.toUpperCase() : word.charAt(0).toUpperCase() + word.slice(1)))
    .join(' ');

// Public voices only. One made privately on our Cartesia account may be another customer's own voice.
export function toVoice(voice: CartesiaVoice): Voice | null {
  if (voice.is_owner || (voice.access && voice.access !== 'public') || (voice.status && voice.status !== 'active')) return null;
  const spoken = [...(voice.locales ?? []), ...(voice.accents ?? [])].map(row => base(row.locale));
  return {
    id: voice.id,
    name: voice.name,
    // Cartesia marks some taglines "(Realistic)", which doesn't help anyone choose.
    tagline: (voice.tagline ?? '').replace(/\s*\([^)]*\)\s*$/, ''),
    description: (voice.description ?? '').trim(),
    gender: GENDERS[voice.gender ?? ''] ?? '',
    languages: [...new Set([base(voice.language), ...spoken])],
    country: voice.country ?? '',
    accent: accentName(voice.accent ?? voice.accents?.find(row => row.is_native)?.accent ?? ''),
    recommended: place.has(voice.id),
  };
}

const DAY_MS = 24 * 60 * 60_000;

// Refreshed daily. When a refresh fails, the last list is used until the next try works.
export function createVoiceLibrary(client: Pick<CartesiaClient, 'listVoices'>, now: () => number = Date.now) {
  let voices: Voice[] | null = null;
  let freshUntil = 0;
  let loading: Promise<Voice[]> | null = null;

  async function load(): Promise<Voice[]> {
    try {
      const rank = (voice: Voice): number => place.get(voice.id) ?? RECOMMENDED.length;
      voices = (await client.listVoices()).flatMap(voice => toVoice(voice) ?? []).sort((a, b) => rank(a) - rank(b));
      freshUntil = now() + DAY_MS;
      return voices;
    } catch (error) {
      if (!voices) throw error;
      console.error('[voice] voice library not refreshed:', (error as Error).message);
      return voices;
    } finally {
      loading = null;
    }
  }

  return async (): Promise<Voice[]> => (voices && now() < freshUntil ? voices : (loading ??= load()));
}
