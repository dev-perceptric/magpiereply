import { AppApiError, type AppClient, type AppConversation } from '../chatwoot.js';

// The customer fields a team can switch on, and the facts Magpie reads from them on each turn.

export type FieldType = 'text' | 'number' | 'currency' | 'percent' | 'link' | 'date' | 'list' | 'checkbox';
export const FIELD_TYPES: FieldType[] = ['text', 'number', 'currency', 'percent', 'link', 'date', 'list', 'checkbox'];
export type CustomerField = { key: string; label: string; description: string; from: 'contact' | 'conversation' | 'company'; type: FieldType };
// What Rails says about a team's own field (custom:<key> or company:custom:<key>): its name, what it means and its type.
export type FieldDetail = { label: string; description: string; type: FieldType };
export type FieldDetails = Record<string, FieldDetail>;

export const MAX_FACTS = 30;
export const MAX_FACT_VALUE = 200;
// The brain accepts at most 60 characters in a fact label.
export const MAX_FACT_LABEL = 60;
// The brain accepts at most 200 characters in a field description.
export const MAX_FIELD_DESCRIPTION = 200;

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
  company_id?: number | null;
  labels?: string[] | null;
  // What Magpie remembers from their earlier chats. Left out while the team has memories off.
  magpie_memories?: string[] | null;
};

export type AppCompany = {
  id: number;
  name?: string | null;
  domain?: string | null;
  description?: string | null;
  contacts_count?: number | null;
  created_at?: number | null;
  custom_attributes?: Record<string, unknown> | null;
};

// Where a turn's customer facts come from. The company is null when no company field is on or the contact has none.
export type CustomerSources = { contact: AppContact | null; conversation: AppConversation; company?: AppCompany | null };

export const CUSTOMER_FIELDS: CustomerField[] = [
  { key: 'name', label: 'Name', description: "The customer's name", from: 'contact', type: 'text' },
  { key: 'email', label: 'Email', description: "The customer's email address", from: 'contact', type: 'text' },
  { key: 'phone_number', label: 'Phone', description: "The customer's phone number", from: 'contact', type: 'text' },
  { key: 'city', label: 'City', description: 'The city the customer is in', from: 'contact', type: 'text' },
  { key: 'country', label: 'Country', description: 'The country the customer is in', from: 'contact', type: 'text' },
  { key: 'country_code', label: 'Country code', description: "The customer's country code", from: 'contact', type: 'text' },
  { key: 'company_name', label: 'Company name', description: 'The company the customer works for', from: 'contact', type: 'text' },
  { key: 'labels', label: 'Labels', description: 'The labels your team put on the customer', from: 'contact', type: 'text' },
  { key: 'signed_up', label: 'Signed up', description: 'The day the customer first appeared', from: 'contact', type: 'date' },
  { key: 'last_seen', label: 'Last seen', description: 'The last day the customer was active', from: 'contact', type: 'date' },
  { key: 'browser', label: 'Browser', description: 'The browser the customer wrote from', from: 'conversation', type: 'text' },
  { key: 'browser_version', label: 'Browser version', description: "The version of the customer's browser", from: 'conversation', type: 'text' },
  { key: 'os', label: 'Operating system', description: "The customer's operating system", from: 'conversation', type: 'text' },
  { key: 'browser_language', label: 'Browser language', description: "The language of the customer's browser", from: 'conversation', type: 'text' },
  { key: 'referer', label: 'Page they wrote from', description: 'The page the customer wrote from', from: 'conversation', type: 'link' },
  { key: 'company:name', label: 'Company', description: "The name of the customer's company", from: 'company', type: 'text' },
  { key: 'company:domain', label: 'Company domain', description: "The company's website domain", from: 'company', type: 'link' },
  { key: 'company:description', label: 'About the company', description: 'What the company does, as your team wrote it', from: 'company', type: 'text' },
  { key: 'company:contacts', label: 'Company contacts', description: 'How many of your contacts work there', from: 'company', type: 'number' },
  { key: 'company:created', label: 'Company added', description: 'The day the company was added', from: 'company', type: 'date' },
];

// Labels are single words in the app, so a rule can take them apart again.
export const LABEL_SEPARATOR = ', ';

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

function builtIn(key: string, { contact, conversation, company }: CustomerSources): unknown {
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
    case 'labels': return contact?.labels?.join(LABEL_SEPARATOR);
    case 'signed_up': return day(contact?.created_at);
    case 'last_seen': return day(contact?.last_activity_at);
    case 'browser': return browser?.browser_name;
    case 'browser_version': return browser?.browser_version;
    case 'os': return browser?.platform_name;
    case 'browser_language': return visit?.browser_language;
    case 'referer': return visit?.referer;
    case 'company:name': return company?.name;
    case 'company:domain': return company?.domain;
    case 'company:description': return company?.description;
    case 'company:contacts': return company?.contacts_count;
    case 'company:created': return day(company?.created_at);
    default: return undefined;
  }
}

const CUSTOM = 'custom:';
const COMPANY_CUSTOM = 'company:custom:';

function read(field: string, sources: CustomerSources): string | null {
  if (field.startsWith(COMPANY_CUSTOM)) return text(sources.company?.custom_attributes?.[field.slice(COMPANY_CUSTOM.length)]);
  if (field.startsWith(CUSTOM)) return text(sources.contact?.custom_attributes?.[field.slice(CUSTOM.length)]);
  return text(builtIn(field, sources));
}

const BUILT_IN = new Map(CUSTOMER_FIELDS.map(field => [field.key, field]));

function labelOf(field: string, details: FieldDetails): string {
  const own = details[field]?.label;
  if (own) return cutAtCodePoints(own, MAX_FACT_LABEL);
  const known = BUILT_IN.get(field);
  if (known) return known.label;
  return cutAtCodePoints(field.replace(/^(company:)?custom:/, ''), MAX_FACT_LABEL);
}

function typeOf(field: string, details: FieldDetails): FieldType {
  return details[field]?.type ?? BUILT_IN.get(field)?.type ?? 'text';
}

// The team's own field details, with drafts saved before details existed read from their old custom labels.
export function fieldDetailsOf(data: { labels?: Record<string, string>; fields?: FieldDetails }): FieldDetails {
  const legacy = Object.fromEntries(
    Object.entries(data.labels ?? {}).map(([key, label]): [string, FieldDetail] => [`${CUSTOM}${key}`, { label, description: '', type: 'text' }]),
  );
  return { ...legacy, ...(data.fields ?? {}) };
}

const DAY_MS = 86_400_000;

function ago(then: Date, now: Date): string {
  const days = Math.round((Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) - Date.UTC(then.getUTCFullYear(), then.getUTCMonth(), then.getUTCDate())) / DAY_MS);
  const future = days < 0;
  const size = Math.abs(days);
  const phrase = (count: number, unit: string) => `${count} ${unit}${count === 1 ? '' : 's'}`;
  if (size === 0) return 'today';
  if (size === 1) return future ? 'tomorrow' : 'yesterday';
  const amount = size < 45 ? phrase(size, 'day') : size < 730 ? phrase(Math.round(size / 30), 'month') : phrase(Math.round(size / 365), 'year');
  return future ? `in ${amount}` : `${amount} ago`;
}

// A value as Magpie should read it, by the field's type. A value that doesn't fit its type is kept as it is.
export function formatValue(type: FieldType, value: string, now: Date): string {
  if (type === 'date') {
    const parsed = /^\d{4}-\d{2}-\d{2}/.test(value) ? new Date(value) : null;
    if (!parsed || Number.isNaN(parsed.getTime())) return value;
    return `${parsed.toISOString().slice(0, 10)} (${ago(parsed, now)})`;
  }
  if (type === 'checkbox') {
    if (value === 'true') return 'Yes';
    if (value === 'false') return 'No';
    return value;
  }
  if (type === 'percent' && /^-?\d+(\.\d+)?$/.test(value)) return `${value}%`;
  return value;
}

// What Magpie is told about the customer, in the order the team enabled the fields. Empty values are left out.
export function customerFacts(
  enabled: string[],
  sources: CustomerSources,
  details: FieldDetails,
  now: Date = new Date(),
): Array<{ label: string; value: string }> {
  const facts: Array<{ label: string; value: string }> = [];
  for (const field of enabled) {
    const value = read(field, sources);
    if (value !== null) facts.push({ label: labelOf(field, details), value: cutAtCodePoints(formatValue(typeOf(field, details), value, now), MAX_FACT_VALUE, '…') });
    if (facts.length === MAX_FACTS) break;
  }
  return facts;
}

// Every enabled field's value as Magpie reads it, keyed by field, null when empty. The Tests tab shows these.
export function customerReads(
  enabled: string[],
  sources: CustomerSources,
  details: FieldDetails,
  now: Date = new Date(),
): Record<string, string | null> {
  return Object.fromEntries(
    enabled.map(field => {
      const value = read(field, sources);
      return [field, value === null ? null : cutAtCodePoints(formatValue(typeOf(field, details), value, now), MAX_FACT_VALUE, '…')];
    }),
  );
}

// The same values keyed for escalation rules: customer:<key>, null when missing or empty. Rules compare the raw
// values, and each of the customer's labels on its own.
export function customerValues(enabled: string[], sources: CustomerSources): Record<string, string | string[] | null> {
  return Object.fromEntries(enabled.map(field => [`customer:${field}`, field === 'labels' ? (sources.contact?.labels ?? null) : read(field, sources)]));
}

// Rule labels for every field a rule can name: the built-in ones and the team's own.
export function fieldLabels(details: FieldDetails): Record<string, string> {
  return {
    ...Object.fromEntries(CUSTOMER_FIELDS.map(field => [`customer:${field.key}`, field.label])),
    ...Object.fromEntries(Object.entries(details).map(([key, detail]) => [`customer:${key}`, detail.label])),
  };
}

// What the team's own fields mean, for the brain's cached team block: enabled fields with a description only.
export function fieldDictionary(enabled: string[], details: FieldDetails): Array<{ label: string; description: string }> {
  return enabled
    .filter(field => details[field]?.description.trim())
    .map(field => ({
      label: labelOf(field, details),
      description: cutAtCodePoints(details[field]!.description.trim(), MAX_FIELD_DESCRIPTION, '…'),
    }))
    .slice(0, MAX_FACTS);
}

export const usesCompany = (enabled: string[]): boolean => enabled.some(field => field.startsWith('company:'));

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

// What earlier chats taught about this customer. Only for one who proved the contact is theirs: anyone can type another
// person's email. A code proves an email, so it has to be the contact's own.
export function rememberedFacts(contact: AppContact | null, customer: { email: string | null; verified: boolean }): Array<{ label: string; value: string }> {
  const isTheirs = customer.verified && contact?.email?.toLowerCase() === customer.email?.toLowerCase();
  if (!isTheirs) return [];
  return (contact?.magpie_memories ?? []).map(memory => ({ label: 'From an earlier chat', value: memory }));
}

// The contact's company, or null when no company field is on, the contact has no company, or it's gone (a 404).
export async function companyOf(
  app: Pick<AppClient, 'getCompany'>,
  accountId: number,
  contact: AppContact | null,
  enabled: string[],
): Promise<AppCompany | null> {
  const id = contact?.company_id;
  if (!usesCompany(enabled) || typeof id !== 'number') return null;
  try {
    return await app.getCompany(accountId, id);
  } catch (error) {
    if (error instanceof AppApiError && error.status === 404) return null;
    throw error;
  }
}
