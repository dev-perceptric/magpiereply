import type { Condition, ConditionOp, EscalationRule, RuleAction } from './types.js';

// Every field the turn knows, by its full name: attribute:<key>, customer:<key> (built-in or custom:<key>), channel.
// A known field with no value for this customer is null; a field that isn't here is unknown. A field with several
// values, such as the customer's labels, is a list.
export type TurnFacts = Record<string, string | string[] | null>;
export type MatchedRule = { id: string; name: string; action: RuleAction; because: string };
export type SkippedRule = { id: string; name: string; unknownFields: string[] };

// Mirrors the channel table in the dashboard (Task 22).
export const CHANNEL_NAMES: Record<string, string> = {
  'Channel::WebWidget': 'Website',
  'Channel::Email': 'Email',
  'Channel::Whatsapp': 'WhatsApp',
  'Channel::Api': 'API',
  'Channel::FacebookPage': 'Messenger',
  'Channel::Instagram': 'Instagram',
  'Channel::TwitterProfile': 'X',
  'Channel::Telegram': 'Telegram',
  'Channel::Line': 'LINE',
  'Channel::Sms': 'SMS',
  'Channel::TwilioSms': 'SMS (Twilio)',
};

const OP_WORDS: Record<ConditionOp, string> = {
  is: 'is',
  is_not: 'is not',
  contains: 'contains',
  greater_than: 'is more than',
  less_than: 'is less than',
};

const DATE_SHAPE = /^\d{4}-\d{2}-\d{2}$/;

const norm = (text: string) => text.trim().toLowerCase();

function asNumber(text: string): number | null {
  if (text.trim() === '') return null;
  const n = Number(text);
  return Number.isFinite(n) ? n : null;
}

// Returns the comparison of left to right (negative, zero, positive), or null when they can't be compared.
function compare(left: string, right: string): number | null {
  const a = asNumber(left);
  const b = asNumber(right);
  if (a !== null && b !== null) return a - b;
  const l = left.trim();
  const r = right.trim();
  if (DATE_SHAPE.test(l) && DATE_SHAPE.test(r)) {
    const da = Date.parse(l);
    const db = Date.parse(r);
    if (!Number.isNaN(da) && !Number.isNaN(db)) return da - db;
  }
  return null;
}

function holds(condition: Condition, actual: string | string[] | null): boolean {
  if (Array.isArray(actual)) {
    return condition.op === 'is_not' ? actual.every(value => holds(condition, value)) : actual.some(value => holds(condition, value));
  }
  if (actual === null) return condition.op === 'is_not';
  switch (condition.op) {
    case 'is':
      return norm(actual) === norm(condition.value);
    case 'is_not':
      return norm(actual) !== norm(condition.value);
    case 'contains':
      return norm(actual).includes(norm(condition.value));
    case 'greater_than': {
      const c = compare(actual, condition.value);
      return c !== null && c > 0;
    }
    case 'less_than': {
      const c = compare(actual, condition.value);
      return c !== null && c < 0;
    }
  }
}

export function describeCondition(condition: Condition, labels: Record<string, string>): string {
  const field = condition.field === 'channel' ? 'Channel' : (labels[condition.field] ?? condition.field);
  const value = condition.field === 'channel' ? (CHANNEL_NAMES[condition.value] ?? condition.value) : condition.value;
  return `${field} ${OP_WORDS[condition.op]} ${value}`;
}

// After a failed detection: the rules that would match if the attributes nobody could read said so. A rule whose other
// conditions already fail, or that uses a field that is gone, can't.
export function mightMatch(rules: EscalationRule[], facts: TurnFacts, unread: string[]): string[] {
  const couldHold = (condition: Condition) =>
    unread.includes(condition.field) || (condition.field in facts && holds(condition, facts[condition.field] ?? null));
  return rules
    .filter(rule => rule.enabled && rule.conditions.some(condition => unread.includes(condition.field)) && rule.conditions.every(couldHold))
    .map(rule => rule.name);
}

export function firstMatch(
  rules: EscalationRule[],
  facts: TurnFacts,
  labels: Record<string, string> = {},
): { rule: MatchedRule | null; skipped: SkippedRule[] } {
  const skipped: SkippedRule[] = [];
  for (const rule of rules) {
    if (!rule.enabled) continue;
    const unknownFields = [...new Set(rule.conditions.map((c) => c.field).filter((f) => !(f in facts)))];
    if (unknownFields.length > 0) {
      skipped.push({ id: rule.id, name: rule.name, unknownFields });
      continue;
    }
    if (rule.conditions.every((c) => holds(c, facts[c.field] ?? null))) {
      const because = rule.conditions.map((c) => describeCondition(c, labels)).join(' and ');
      return { rule: { id: rule.id, name: rule.name, action: rule.action, because }, skipped };
    }
  }
  return { rule: null, skipped };
}
