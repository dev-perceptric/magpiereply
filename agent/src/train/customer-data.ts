import { AppApiError, type AppClient, type AppConversation } from '../chatwoot.js';

// The customer fields a team can switch on, and the facts Magpie reads from them on each turn.

export type CustomerField = { key: string; label: string; description: string; from: 'contact' | 'conversation' };

export const MAX_FACTS = 30;
export const MAX_FACT_VALUE = 200;
// The brain accepts at most 60 characters in a fact label.
export const MAX_FACT_LABEL = 60;

export type AppContact = {
  id: number;
  name?: string | null;
  email?: string | null;
  phone_number?: string | null;
  identifier?: string | null;
  created_at?: number | null;
  last_activity_at?: number | null;
  additional_attributes?: Record<string, unknown> | null;
  custom_attributes?: Record<string, unknown> | null;
};

export const CUSTOMER_FIELDS: CustomerField[] = [
  { key: 'name', label: 'Name', description: "The customer's name", from: 'contact' },
  { key: 'email', label: 'Email', description: "The customer's email address", from: 'contact' },
  { key: 'phone_number', label: 'Phone', description: "The customer's phone number", from: 'contact' },
  { key: 'city', label: 'City', description: 'The city the customer is in', from: 'contact' },
  { key: 'country', label: 'Country', description: 'The country the customer is in', from: 'contact' },
  { key: 'country_code', label: 'Country code', description: "The customer's country code", from: 'contact' },
  { key: 'company_name', label: 'Company name', description: 'The company the customer works for', from: 'contact' },
  { key: 'signed_up', label: 'Signed up', description: 'The day the customer first appeared', from: 'contact' },
  { key: 'last_seen', label: 'Last seen', description: 'The last day the customer was active', from: 'contact' },
  { key: 'browser', label: 'Browser', description: 'The browser the customer wrote from', from: 'conversation' },
  { key: 'browser_version', label: 'Browser version', description: "The version of the customer's browser", from: 'conversation' },
  { key: 'os', label: 'Operating system', description: "The customer's operating system", from: 'conversation' },
  { key: 'browser_language', label: 'Browser language', description: "The language of the customer's browser", from: 'conversation' },
  { key: 'referer', label: 'Page they wrote from', description: 'The page the customer wrote from', from: 'conversation' },
];

type Bag = Record<string, unknown> | null | undefined;

function asBag(value: unknown): Bag {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Record<string, unknown>) : null;
}

// The brain counts characters, not UTF-16 units, and refuses a lone half of an emoji, so cut on whole characters.
function cutAtCodePoints(raw: string, max: number, ellipsis = ''): string {
  const characters = Array.from(raw);
  return characters.length > max ? `${characters.slice(0, max - ellipsis.length).join('')}${ellipsis}` : raw;
}

function text(value: unknown): string | null {
  const raw = typeof value === 'string' ? value.trim() : typeof value === 'number' || typeof value === 'boolean' ? String(value) : '';
  if (!raw) return null;
  return cutAtCodePoints(raw, MAX_FACT_VALUE, '…');
}

function day(seconds: number | null | undefined): string | null {
  return typeof seconds === 'number' && Number.isFinite(seconds) ? new Date(seconds * 1000).toISOString().slice(0, 10) : null;
}

function builtIn(key: string, contact: AppContact | null, conversation: AppConversation): unknown {
  const extra = contact?.additional_attributes;
  const visit = conversation.additional_attributes;
  const browser = asBag(visit?.browser);
  switch (key) {
    case 'name': return contact?.name;
    case 'email': return contact?.email;
    case 'phone_number': return contact?.phone_number;
    case 'city': return extra?.city;
    case 'country': return extra?.country;
    case 'country_code': return extra?.country_code;
    case 'company_name': return extra?.company_name;
    case 'signed_up': return day(contact?.created_at);
    case 'last_seen': return day(contact?.last_activity_at);
    case 'browser': return browser?.browser_name;
    case 'browser_version': return browser?.browser_version;
    case 'os': return browser?.platform_name;
    case 'browser_language': return visit?.browser_language;
    case 'referer': return visit?.referer;
    default: return undefined;
  }
}

function read(field: string, contact: AppContact | null, conversation: AppConversation): string | null {
  if (field.startsWith('custom:')) return text(contact?.custom_attributes?.[field.slice('custom:'.length)]);
  return text(builtIn(field, contact, conversation));
}

function labelOf(field: string, customLabels: Record<string, string>): string {
  if (field.startsWith('custom:')) {
    const key = field.slice('custom:'.length);
    return cutAtCodePoints(customLabels[key] || key, MAX_FACT_LABEL);
  }
  return CUSTOMER_FIELDS.find(known => known.key === field)?.label ?? field;
}

// What Magpie is told about the customer, in the order the team enabled the fields. Empty values are left out.
export function customerFacts(
  enabled: string[],
  contact: AppContact | null,
  conversation: AppConversation,
  customLabels: Record<string, string>,
): Array<{ label: string; value: string }> {
  const facts: Array<{ label: string; value: string }> = [];
  for (const field of enabled) {
    const value = read(field, contact, conversation);
    if (value !== null) facts.push({ label: labelOf(field, customLabels), value });
    if (facts.length === MAX_FACTS) break;
  }
  return facts;
}

// The same values keyed for escalation rules: customer:<key>, null when missing or empty.
export function customerValues(enabled: string[], contact: AppContact | null, conversation: AppConversation): Record<string, string | null> {
  return Object.fromEntries(enabled.map(field => [`customer:${field}`, read(field, contact, conversation)]));
}

// The conversation's contact, or null when the app no longer has one (a 404). Other failures still fail the turn.
export async function contactOf(app: AppClient, accountId: number, conversation: AppConversation): Promise<AppContact | null> {
  const id = conversation.meta.sender?.id;
  if (id === undefined) return null;
  try {
    return await app.getContact(accountId, id);
  } catch (error) {
    if (error instanceof AppApiError && error.status === 404) return null;
    throw error;
  }
}
