import { ref } from 'vue';

// A voice agent as the server sends it, and what the editor offers.
export const voiceDraft = (change = {}) => ({
  name: 'Riley',
  business: 'Acme',
  job: 'Answer questions.',
  timezone: 'UTC',
  greeting: 'Thanks for calling {business}.',
  first_speaker: 'agent',
  interruptions: 'auto',
  notice: { on: true, text: '' },
  voice: 'v1',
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
  transfer: { guidance: '', speech: 'auto' },
  ending: { guidance: '', speech: 'auto' },
  pause: { guidance: '', speech: 'auto', on: true, seconds: 30 },
  keypad: { guidance: '', speech: 'auto', on: false },
  voicemail: { guidance: '', speech: 'auto', on: false, message: 'Hello.' },
  silence: { check_in: 10, hang_up: 40 },
  noise: 'auto',
  hearing: 'auto',
  model: { id: 'm1', temperature: 0.4, tokens: null, fallback: true },
  prompt_optimization: true,
  early_reply: true,
  ...change,
});

export const voiceAgent = (change = {}) => ({
  id: 3,
  name: 'Riley',
  published_at: null,
  unpublished: true,
  numbers: [],
  calls: 0,
  test_minutes_left: 20,
  ...change,
});

const voice = (id, name, change = {}) => ({
  id,
  name,
  tagline: 'Warm Guide',
  description: '',
  gender: 'female',
  languages: ['en'],
  country: 'US',
  accent: 'American',
  recommended: false,
  sample_url: `https://agent.example.com/${id}`,
  ...change,
});

export const voiceOptions = () => ({
  voices: [
    voice('v1', 'Iris'),
    voice('v2', 'Emilio', { gender: 'male', languages: ['es'], country: 'ES' }),
    voice('v3', 'Arlo', { gender: 'male', accent: 'Australian' }),
  ],
  languages: ['en', 'es', 'fr'],
  regions: ['en-GB', 'es-MX', 'es-ES'],
  max_languages: 2,
  emotions: ['calm'],
  models: [
    { id: 'm1', name: 'One', fixed_temperature: false },
    { id: 'm2', name: 'Two', fixed_temperature: true },
  ],
  limits: {
    speed: [0.6, 1.5],
    volume: [0.5, 2],
    checkIn: [5, 60],
    hangUp: [20, 240],
    pause: [5, 120],
    tokens: [1, 4096],
  },
  max: {
    job: 300,
    greeting: 300,
    instructions: 12000,
    content: 100,
    contentTitle: 200,
    contentBody: 5000,
    procedures: 30,
    procedureName: 80,
    procedureWhen: 300,
    procedureSteps: 3000,
    pronunciations: 100,
    statements: 5,
    statement: 1000,
    transfers: 15,
    guidance: 1000,
  },
  lookups: [],
});

// Mount options for one voice page, with the draft it edits.
export const voicePage = (change = {}) => {
  const draft = ref(voiceDraft(change));
  const page = {
    draft,
    options: ref(voiceOptions()),
    agent: ref(voiceAgent()),
    save: vi.fn().mockResolvedValue(true),
  };
  return {
    page,
    mountOptions: {
      attachTo: document.body,
      global: {
        provide: { voiceAgent: page, aiAgent: { saveState: ref('idle') } },
        directives: { tooltip: () => {} },
        stubs: {
          RouterLink: { template: '<a><slot /></a>' },
          TeleportWithDirection: { template: '<div><slot /></div>' },
        },
      },
    },
  };
};
