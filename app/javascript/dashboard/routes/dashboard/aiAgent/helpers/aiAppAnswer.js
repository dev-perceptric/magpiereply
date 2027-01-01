// Reads the answer someone pasted from ChatGPT: a JSON block, often with a sentence before or after it.
// Gives { note, changes }, or null when there's nothing to use.
const FENCE = /```(?:json)?\s*([\s\S]*?)```/gi;

const parse = text => {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
};
const between = (text, open, close) => {
  const start = text.indexOf(open);
  const end = text.lastIndexOf(close);
  return start >= 0 && end > start ? text.slice(start, end + 1) : '';
};
const isObject = value =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

export const readAiAnswer = (text, defaultNote) => {
  const blocks = [...text.matchAll(FENCE)].map(match => match[1]).reverse();
  const candidates = [
    ...blocks,
    text,
    between(text, '{', '}'),
    between(text, '[', ']'),
  ];
  const answers = candidates.map(parse).map(found => {
    const changes = Array.isArray(found) ? found : found?.changes;
    if (!Array.isArray(changes) || !changes.length) return null;
    if (!changes.every(change => isObject(change) && change.section))
      return null;
    const note = typeof found.note === 'string' ? found.note.trim() : '';
    return { note: note || defaultNote, changes };
  });
  return answers.find(Boolean) ?? null;
};
