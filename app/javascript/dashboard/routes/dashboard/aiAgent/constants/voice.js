// The kinds of work a new voice agent can start from, with the words each one begins with on the server.
export const VOICE_JOBS = [
  { key: 'support', icon: 'i-lucide-headphones' },
  { key: 'reception', icon: 'i-lucide-concierge-bell' },
  { key: 'after_hours', icon: 'i-lucide-moon' },
  { key: 'other', icon: 'i-lucide-sparkles' },
];

export const CALL_OUTCOMES = {
  answered: { color: 'teal', icon: 'i-lucide-check' },
  message: { color: 'amber', icon: 'i-lucide-mail' },
  transferred: { color: 'iris', icon: 'i-lucide-phone-forwarded' },
  dropped: { color: 'slate', icon: 'i-lucide-phone-missed' },
  silent: { color: 'slate', icon: 'i-lucide-volume-x' },
};

// The home of each language, for its flag.
const LANGUAGE_COUNTRY = {
  ar: 'sa',
  bg: 'bg',
  bn: 'bd',
  cs: 'cz',
  da: 'dk',
  de: 'de',
  el: 'gr',
  en: 'us',
  es: 'es',
  fi: 'fi',
  fr: 'fr',
  gu: 'in',
  he: 'il',
  hi: 'in',
  hu: 'hu',
  id: 'id',
  it: 'it',
  ja: 'jp',
  ka: 'ge',
  kn: 'in',
  ko: 'kr',
  ml: 'in',
  mr: 'in',
  ms: 'my',
  nl: 'nl',
  no: 'no',
  or: 'in',
  pa: 'in',
  pl: 'pl',
  pt: 'pt',
  ro: 'ro',
  ru: 'ru',
  sk: 'sk',
  sv: 'se',
  ta: 'in',
  te: 'in',
  th: 'th',
  tl: 'ph',
  tr: 'tr',
  uk: 'ua',
  ur: 'pk',
  vi: 'vn',
  zh: 'cn',
};
export const languageCountry = code => LANGUAGE_COUNTRY[code] ?? '';
export const voiceCountry = voice =>
  /^[a-z]{2}$/i.test(voice.country)
    ? voice.country
    : languageCountry(voice.languages[0]);

const nameWith = (type, locale, code) =>
  new Intl.DisplayNames([locale], { type }).of(code) ?? code;
export const languageName = (code, locale = 'en') =>
  nameWith('language', locale, code);
// "es-MX" becomes "Mexico".
export const regionName = (code, locale = 'en') =>
  nameWith('region', locale, code.split('-')[1]);
