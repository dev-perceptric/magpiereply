import { z } from 'zod';

// The {{placeholders}} in a custom connector's address and body. The verified email is filled in by code; the rest are
// details Magpie asks the customer for, checked here before they go anywhere.

export const EMAIL = 'verified_email';
export const EMAIL_PLACEHOLDER = `{{${EMAIL}}}`;
export const MAX_INPUTS = 5;
const PLACEHOLDER = /\{\{\s*([a-z][a-z0-9_]{0,39})\s*\}\}/g;
const MAX_VALUE = 200;

export const INPUT_KINDS = ['text', 'number', 'date'] as const;
export const InputBody = z
  .object({
    name: z.string().regex(/^[a-z][a-z0-9_]{0,39}$/),
    kind: z.enum(INPUT_KINDS),
    ask: z.string().trim().min(1, 'Describe each detail, so Magpie knows what to ask for.').max(200),
  })
  .strict();
export type ConnectorInputField = z.infer<typeof InputBody>;
export type Values = Record<string, string>;

export function placeholdersIn(text: string): string[] {
  return [...new Set([...text.matchAll(PLACEHOLDER)].map(match => match[1]!))];
}

// Something that looks like a placeholder but can't be one, such as {{Order number}}.
export function hasBrokenPlaceholder(text: string): boolean {
  return /\{\{|\}\}/.test(text.replace(PLACEHOLDER, ''));
}

export function fill(text: string, values: Values, escape: (value: string) => string = value => value): string {
  return text.replace(PLACEHOLDER, (_, name: string) => escape(values[name] ?? ''));
}

// Fills a JSON body value by value, so nothing a customer types can add to it or change its shape.
export function fillBody(body: string, values: Values, inputs: ConnectorInputField[]): string {
  const numbers = new Set(inputs.filter(input => input.kind === 'number').map(input => input.name));
  const walk = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map(walk);
    if (value !== null && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([key, child]) => [key, walk(child)]));
    if (typeof value !== 'string') return value;
    // A number on its own is sent as a number.
    const [only] = placeholdersIn(value);
    if (only && numbers.has(only) && value.trim().replace(PLACEHOLDER, '') === '') return Number(values[only]);
    return fill(value, values);
  };
  return JSON.stringify(walk(JSON.parse(body)));
}

function isValid(kind: ConnectorInputField['kind'], value: string): boolean {
  if (kind === 'number') return /^-?\d{1,15}(\.\d{1,6})?$/.test(value);
  if (kind === 'date') return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`));
  // A letter or digit is needed, so a value such as ".." can't change which address is called.
  return value.length <= MAX_VALUE && /[\p{L}\p{N}]/u.test(value) && !/\p{Cc}/u.test(value);
}

const FORMS = { text: '', number: ' It must be a number.', date: ' It must be a date.' };

// Thrown with what to ask the customer first.
export class MissingDetail extends Error {}

// The details the model passed, or what it should still ask the customer.
export function readValues(inputs: ConnectorInputField[], given: Record<string, unknown>): { values: Values } | { ask: string } {
  const values: Values = {};
  for (const { name, kind, ask } of inputs) {
    const value = String(given[name] ?? '').trim();
    if (!isValid(kind, value)) return { ask: `Ask the customer for this first: ${ask}.${FORMS[kind]}` };
    values[name] = value;
  }
  return { values };
}

export function schemaOf(inputs: ConnectorInputField[]): object {
  return {
    type: 'object',
    properties: Object.fromEntries(
      inputs.map(({ name, kind, ask }) => [name, { type: 'string', description: kind === 'date' ? `${ask}. Write it as YYYY-MM-DD.` : ask }]),
    ),
    required: inputs.map(({ name }) => name),
  };
}
