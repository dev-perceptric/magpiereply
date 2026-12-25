// What a voice agent can be set to: Cartesia's languages, emotions, models and limits, from docs.cartesia.ai.
// The dashboard reads these lists from the service, so they're kept in this one place.

const split = (text: string): string[] => text.trim().split(/\s+/);

export const LANGUAGES = split(`
  ar bg bn cs da de el en es fi fr gu he hi hu id it ja ka kn ko ml mr ms nl no or pa pl pt ro ru sk sv ta te th tl tr uk ur vi zh
`);
// Regional forms. Each sets the accent, and how numbers and dates are read.
export const REGIONS = split(`
  ar-AE ar-EG ar-SA bg-BG bn-IN cs-CZ da-DK de-AT de-CH de-DE el-GR en-AU en-CA en-GB en-IE en-IN en-NZ en-SG en-US en-ZA es-AR es-BO es-CL
  es-CO es-DO es-EC es-ES es-MX es-PA es-PE es-PR es-US fi-FI fr-BE fr-CA fr-FR gu-IN he-IL hi-IN hu-HU id-ID it-IT ja-JP ka-GE kn-IN ko-KR
  ml-IN mr-IN ms-MY nl-BE nl-NL no-NO or-IN pa-IN pl-PL pt-BR pt-PT ro-RO ru-RU sk-SK sv-SE ta-IN te-IN th-TH tl-PH tr-TR uk-UA ur-IN vi-VN
  zh-CN zh-TW
`);
// Cartesia refuses an agent with more than five languages besides its main one.
export const MAX_LANGUAGES = 6;
export const MAIN_LANGUAGE = 'en';

// Moods that suit a support line, out of the many Cartesia has. They work in English only.
export const EMOTIONS = split('neutral calm content happy enthusiastic grateful sympathetic apologetic confident curious');

// From GET /v1/agents/models, December 2026. Some models only accept a temperature of their own.
export const MODELS: ReadonlyArray<{ id: string; name: string; fixedTemperature?: boolean }> = [
  { id: 'gpt-5.6-luna', name: 'GPT-5.6 Luna' },
  { id: 'gpt-5.4-mini', name: 'GPT-5.4 mini' },
  { id: 'gpt-4.1-mini', name: 'GPT-4.1 mini' },
  { id: 'gpt-4.1', name: 'GPT-4.1' },
  { id: 'claude-haiku-5.5', name: 'Claude Haiku 5.5', fixedTemperature: true },
  { id: 'claude-haiku-4.5', name: 'Claude Haiku 4.5' },
  { id: 'gemini-3.5-flash-lite', name: 'Gemini 3.5 Flash-Lite' },
  { id: 'gemini-3.1-flash-lite', name: 'Gemini 3.1 Flash-Lite' },
];

// A value outside these would fail the whole publish.
export const LIMITS = {
  speed: [0.6, 1.5],
  volume: [0.5, 2],
  checkIn: [5, 60],
  hangUp: [20, 240],
  pause: [5, 120],
  tokens: [1, 4096],
} as const;

export const MAX = {
  name: 40,
  business: 100,
  job: 300,
  greeting: 300,
  notice: 160,
  instructions: 12_000,
  procedures: 30,
  procedureName: 80,
  procedureWhen: 300,
  procedureSteps: 3000,
  content: 100,
  contentTitle: 200,
  contentBody: 5000,
  words: 60,
  word: 40,
  pronunciations: 100,
  statements: 5,
  statement: 1000,
  transfers: 15,
  guidance: 1000,
} as const;
