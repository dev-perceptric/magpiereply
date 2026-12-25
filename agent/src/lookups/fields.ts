// Reads and trims the JSON a team's own API answers with. A field is written as a path: "plan.name", or
// "orders[].status" for the status of every order.

const LIST = '[]';
const MAX_FIELDS = 100;
const MAX_DEPTH = 6;
const MAX_ROWS = 20;
const SAMPLE_CHARS = 60;
// Names that suggest a value nobody should read out in a chat; they start hidden.
const SENSITIVE = /pass(word|wd)?$|secret|token|api_?key|ssn|social_?security|card_?number|cvv|cvc|iban|account_?number|routing/i;

export interface Field {
  path: string;
  sample: string;
  sensitive: boolean;
  matchesEmail: boolean;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

// A key holding a dot or brackets can't be told apart from a path, so it can't be picked.
function join(path: string, key: string): string | null {
  if (/[.[\]]/.test(key) || key === '') return null;
  return path === '' ? key : `${path}.${key}`;
}

// Every value in the answer, with one sample each, for the team to pick from.
export function fieldsOf(answer: unknown, email: string): Field[] {
  const found = new Map<string, Field>();
  const walk = (value: unknown, path: string, depth: number): void => {
    if (depth > MAX_DEPTH || found.size >= MAX_FIELDS) return;
    if (Array.isArray(value)) {
      value.slice(0, MAX_ROWS).forEach(row => walk(row, `${path}${LIST}`, depth + 1));
    } else if (isRecord(value)) {
      for (const [key, child] of Object.entries(value)) {
        const next = join(path, key);
        if (next) walk(child, next, depth + 1);
      }
    } else if (path !== '') {
      const matchesEmail = String(value).toLowerCase() === email.toLowerCase();
      const seen = found.get(path);
      if (seen) seen.matchesEmail ||= matchesEmail;
      else found.set(path, { path, sample: String(value ?? '').slice(0, SAMPLE_CHARS), sensitive: SENSITIVE.test(path), matchesEmail });
    }
  };
  walk(answer, '', 0);
  return [...found.values()];
}

// Only the picked fields, in the answer's own shape. Undefined when none are there.
export function pick(answer: unknown, fields: string[]): unknown {
  const wanted = new Set(fields);
  const walk = (value: unknown, path: string): unknown => {
    if (Array.isArray(value)) {
      const rows = value.slice(0, MAX_ROWS).map(row => walk(row, `${path}${LIST}`)).filter(row => row !== undefined);
      return rows.length > 0 ? rows : undefined;
    }
    if (isRecord(value)) {
      const kept = Object.entries(value).flatMap(([key, child]) => {
        const next = join(path, key);
        const picked = next ? walk(child, next) : undefined;
        return picked === undefined ? [] : [[key, picked] as const];
      });
      return kept.length > 0 ? Object.fromEntries(kept) : undefined;
    }
    return wanted.has(path) ? value : undefined;
  };
  return walk(answer, '');
}

function segmentsOf(path: string): string[] {
  return path.split('.').flatMap(part => {
    const lists = part.match(/\[\]/g)?.length ?? 0;
    const key = part.slice(0, part.length - lists * LIST.length);
    return [...(key ? [key] : []), ...Array<string>(lists).fill(LIST)];
  });
}

// Keeps only what carries the customer's email in the chosen field: rows of a list that don't are dropped, and an
// answer without a match is nobody's (undefined).
export function onlyForEmail(answer: unknown, emailField: string, email: string): unknown {
  const walk = (value: unknown, [segment, ...rest]: string[]): unknown => {
    if (segment === undefined) return String(value ?? '').toLowerCase() === email.toLowerCase() ? value : undefined;
    if (segment === LIST) {
      if (!Array.isArray(value)) return undefined;
      const rows = value.map(row => walk(row, rest)).filter(row => row !== undefined);
      return rows.length > 0 ? rows : undefined;
    }
    if (!isRecord(value)) return undefined;
    const child = walk(value[segment], rest);
    return child === undefined ? undefined : { ...value, [segment]: child };
  };
  return walk(answer, segmentsOf(emailField));
}
