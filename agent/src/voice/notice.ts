// The line that tells callers the call may be recorded, and where it goes in the greeting.

const NOTICES: Record<string, string> = {
  en: 'This call may be recorded.',
  es: 'Esta llamada puede ser grabada.',
  fr: 'Cet appel peut être enregistré.',
  de: 'Dieser Anruf kann aufgezeichnet werden.',
  it: 'Questa chiamata può essere registrata.',
  pt: 'Esta chamada pode ser gravada.',
  nl: 'Dit gesprek kan worden opgenomen.',
  pl: 'Ta rozmowa może być nagrywana.',
  ru: 'Этот звонок может быть записан.',
  uk: 'Цей дзвінок може бути записаний.',
  tr: 'Bu görüşme kaydedilebilir.',
  vi: 'Cuộc gọi này có thể được ghi âm.',
  hi: 'यह कॉल रिकॉर्ड की जा सकती है।',
  ja: 'この通話は録音される場合があります。',
  zh: '本次通话可能会被录音。',
  ko: '이 통화는 녹음될 수 있습니다.',
  ar: 'قد يتم تسجيل هذه المكالمة.',
};

export interface NoticeSettings {
  notice: { on: boolean; text: string };
  languages: string[];
}

// The team's own wording is in the main language, so other languages use the built-in line when there is one.
export function noticeFor(settings: NoticeSettings, language = settings.languages[0] ?? 'en'): string {
  if (!settings.notice.on) return '';
  const own = settings.notice.text.trim();
  const isMain = language === settings.languages[0];
  if (own && (isMain || !NOTICES[language])) return own;
  return NOTICES[language] ?? NOTICES.en!;
}

// The end of a sentence and the space after it. Matches ". " in "Hello. How"; leaves "3.5" alone.
const SENTENCE_END = /(?:[.!?।؟]["”’)]*\s+|[。！？]\s*)/g;
// Matches "Dr." and "St." at the end, where the dot doesn't end the sentence.
const SHORT_WORD = /(?:^|\s)(?:dr|mr|mrs|ms|st|jr|sr|co|inc|ltd|ave|no|sra?|dra)\.$/i;
const QUESTION = /[?？؟]["”’)]*$/;
const ENDED = /[.!?।؟。！？]["”’)]*$/;

// Puts the notice right before the greeting's closing question, so the question is the last thing callers hear.
export function withNotice(greeting: string, notice: string): string {
  const text = greeting.trim();
  const line = notice.trim();
  if (!line || text.toLowerCase().includes(line.toLowerCase())) return text;
  if (!text) return line;
  if (!QUESTION.test(text)) return `${text}${ENDED.test(text) ? '' : '.'} ${line}`;
  const cut = [...text.matchAll(SENTENCE_END)]
    .map(match => ({ end: match.index + match[0].length, before: text.slice(0, match.index + match[0].trimEnd().length) }))
    .filter(place => place.end < text.length && !SHORT_WORD.test(place.before))
    .at(-1);
  return cut ? `${cut.before} ${line} ${text.slice(cut.end)}` : `${line} ${text}`;
}
