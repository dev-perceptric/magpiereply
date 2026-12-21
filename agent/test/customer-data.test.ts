import { describe, expect, it, vi } from 'vitest';
import type { AppConversation } from '../src/chatwoot.js';
import {
  companyOf,
  CUSTOMER_FIELDS,
  customerFacts,
  customerValues,
  fieldDetailsOf,
  fieldDictionary,
  formatValue,
  MAX_FACTS,
  type AppCompany,
  type AppContact,
  type FieldDetails,
} from '../src/train/customer-data.js';
import { AppApiError } from '../src/chatwoot.js';

const CONTACT: AppContact = {
  id: 9,
  name: 'Ada',
  email: 'ada@example.com',
  phone_number: '+15550001',
  created_at: Date.UTC(2024, 0, 5) / 1000,
  additional_attributes: { country: 'Canada', city: 'Toronto' },
  custom_attributes: { plan: 'Pro' },
};

const CONVERSATION: AppConversation = {
  id: 55,
  meta: {},
  additional_attributes: { browser: { browser_name: 'Firefox', platform_name: 'macOS' } },
};

const NOW = new Date(Date.UTC(2024, 2, 5));

// The old call shape: custom labels by attribute key, read through fieldDetailsOf like a draft saved before fields existed.
function facts(enabled: string[], contact: AppContact | null, labels: Record<string, string> = {}, conversation = CONVERSATION) {
  return customerFacts(enabled, { contact, conversation }, fieldDetailsOf({ labels }), NOW);
}

describe('customerFacts', () => {
  it('follows the enabled order and labels', () => {
    expect(facts(['country', 'name', 'custom:plan'], CONTACT, { plan: 'Plan' })).toEqual([
      { label: 'Country', value: 'Canada' },
      { label: 'Name', value: 'Ada' },
      { label: 'Plan', value: 'Pro' },
    ]);
  });

  it('leaves out empty values and cuts long ones', () => {
    const contact = { ...CONTACT, email: '', phone_number: null, custom_attributes: { notes: 'x'.repeat(500), plan: { nested: true } } };
    const got = facts(['email', 'phone_number', 'custom:notes', 'custom:plan'], contact);
    expect(got).toEqual([{ label: 'notes', value: `${'x'.repeat(199)}…` }]);
    expect(JSON.stringify(got)).not.toContain('null');
  });

  it('never splits an emoji when it cuts a value', () => {
    const contact = { ...CONTACT, custom_attributes: { notes: `${'x'.repeat(198)}😀tail` } };
    const [fact] = facts(['custom:notes'], contact) as [{ label: string; value: string }];
    expect(fact.value).toBe(`${'x'.repeat(198)}😀…`);
    expect(JSON.stringify(fact)).not.toMatch(/\\ud[89ab]/i);
    expect(Array.from(fact.value)).toHaveLength(200);
  });

  it('never splits an emoji when it cuts a label', () => {
    const [fact] = facts(['custom:k'], { ...CONTACT, custom_attributes: { k: 'v' } }, { k: `${'L'.repeat(59)}😀more` }) as [{ label: string; value: string }];
    expect(fact.label).toBe(`${'L'.repeat(59)}😀`);
  });

  it('counts an emoji as one character when it decides whether to cut', () => {
    const value = '😀'.repeat(200);
    const [fact] = facts(['custom:k'], { ...CONTACT, custom_attributes: { k: value } }) as [{ label: string; value: string }];
    expect(fact.value).toBe(value);
  });

  it('cuts a long custom attribute label to 60 characters', () => {
    const got = facts(['custom:long'], { ...CONTACT, custom_attributes: { long: 'v' } }, { long: 'L'.repeat(100) });
    expect(got).toEqual([{ label: 'L'.repeat(60), value: 'v' }]);
  });

  it('reads browser details from the conversation', () => {
    expect(facts(['browser', 'os'], CONTACT)).toEqual([
      { label: 'Browser', value: 'Firefox' },
      { label: 'Operating system', value: 'macOS' },
    ]);
  });

  it('formats dates and reads text, numbers and booleans', () => {
    const contact = { ...CONTACT, custom_attributes: { seats: 3, vip: true } };
    expect(facts(['signed_up', 'custom:seats', 'custom:vip'], contact)).toEqual([
      { label: 'Signed up', value: '2024-01-05 (2 months ago)' },
      { label: 'seats', value: '3' },
      { label: 'vip', value: 'true' },
    ]);
  });

  it('works with no contact', () => {
    expect(facts(['name', 'browser'], null)).toEqual([{ label: 'Browser', value: 'Firefox' }]);
  });

  it('sends 30 facts at most', () => {
    const keys = Array.from({ length: 40 }, (_, index) => `k${index}`);
    const custom = Object.fromEntries(keys.map(key => [key, 'v']));
    const got = facts(keys.map(key => `custom:${key}`), { ...CONTACT, custom_attributes: custom });
    expect(got).toHaveLength(MAX_FACTS);
  });
});

describe('customerValues', () => {
  it('has every enabled key, with null for a missing value', () => {
    expect(customerValues(['name', 'email', 'custom:plan'], { contact: { ...CONTACT, email: '' }, conversation: CONVERSATION })).toEqual({
      'customer:name': 'Ada',
      'customer:email': null,
      'customer:custom:plan': 'Pro',
    });
  });
});

describe('CUSTOMER_FIELDS', () => {
  it('lists the 14 people and visit fields and 5 company fields', () => {
    expect(CUSTOMER_FIELDS.filter(field => field.from !== 'company')).toHaveLength(14);
    expect(CUSTOMER_FIELDS.filter(field => field.from === 'company').map(field => field.key)).toEqual([
      'company:name', 'company:domain', 'company:description', 'company:contacts', 'company:created',
    ]);
  });
});

const DETAILS: FieldDetails = {
  'custom:plan': { label: 'Plan', description: "The customer's billing plan: Free, Pro or Enterprise", type: 'list' },
  'custom:renews': { label: 'Renews', description: 'When the plan renews', type: 'date' },
  'custom:beta': { label: 'Beta tester', description: '', type: 'checkbox' },
  'custom:share': { label: 'Share', description: 'Share of seats used', type: 'percent' },
  'company:custom:tier': { label: 'Account tier', description: 'Strategic, Growth or Self-serve', type: 'list' },
};

describe('typed fields', () => {
  it('formats dates with how long ago', () => {
    expect(formatValue('date', '2024-03-01', NOW)).toBe('2024-03-01 (4 days ago)');
    expect(formatValue('date', '2024-03-04', NOW)).toBe('2024-03-04 (yesterday)');
    expect(formatValue('date', '2024-03-05T10:00:00Z', NOW)).toBe('2024-03-05 (today)');
    expect(formatValue('date', '2025-04-05', NOW)).toBe('2025-04-05 (in 13 months)');
    expect(formatValue('date', '2019-03-05', NOW)).toBe('2019-03-05 (5 years ago)');
  });

  it('formats checkboxes as yes or no and percents with a sign', () => {
    expect(formatValue('checkbox', 'true', NOW)).toBe('Yes');
    expect(formatValue('checkbox', 'false', NOW)).toBe('No');
    expect(formatValue('percent', '40', NOW)).toBe('40%');
    expect(formatValue('percent', '40%', NOW)).toBe('40%');
  });

  it("keeps a value that doesn't parse as text", () => {
    expect(formatValue('date', 'next spring', NOW)).toBe('next spring');
    expect(formatValue('checkbox', 'maybe', NOW)).toBe('maybe');
  });

  it('uses the field details for labels and types', () => {
    const contact = { ...CONTACT, custom_attributes: { plan: 'Pro', renews: '2024-04-04', beta: false, share: 75 } };
    expect(customerFacts(['custom:plan', 'custom:renews', 'custom:beta', 'custom:share'], { contact, conversation: CONVERSATION }, DETAILS, NOW)).toEqual([
      { label: 'Plan', value: 'Pro' },
      { label: 'Renews', value: '2024-04-04 (in 30 days)' },
      { label: 'Beta tester', value: 'No' },
      { label: 'Share', value: '75%' },
    ]);
  });

  it('reads labels when fields is missing', () => {
    expect(fieldDetailsOf({ labels: { plan: 'Plan' } })).toEqual({ 'custom:plan': { label: 'Plan', description: '', type: 'text' } });
    expect(fieldDetailsOf({ labels: { plan: 'Old' }, fields: DETAILS })['custom:plan']!.label).toBe('Plan');
  });

  it('the dictionary has enabled fields with a description only', () => {
    expect(fieldDictionary(['name', 'custom:plan', 'custom:beta', 'company:custom:tier'], DETAILS)).toEqual([
      { label: 'Plan', description: "The customer's billing plan: Free, Pro or Enterprise" },
      { label: 'Account tier', description: 'Strategic, Growth or Self-serve' },
    ]);
  });

  it('cuts a long description to 200 characters', () => {
    const [entry] = fieldDictionary(['custom:x'], { 'custom:x': { label: 'X', description: 'd'.repeat(300), type: 'text' } });
    expect(Array.from(entry!.description)).toHaveLength(200);
  });
});

const COMPANY: AppCompany = {
  id: 4,
  name: 'Acme GmbH',
  domain: 'acme.io',
  contacts_count: 12,
  created_at: Date.UTC(2023, 2, 5) / 1000,
  custom_attributes: { tier: 'Strategic' },
};

describe('company fields', () => {
  it('reads company fields through the contact\'s company', () => {
    const sources = { contact: { ...CONTACT, company_id: 4 }, conversation: CONVERSATION, company: COMPANY };
    expect(customerFacts(['company:name', 'company:domain', 'company:contacts', 'company:created', 'company:custom:tier'], sources, DETAILS, NOW)).toEqual([
      { label: 'Company', value: 'Acme GmbH' },
      { label: 'Company domain', value: 'acme.io' },
      { label: 'Company contacts', value: '12' },
      { label: 'Company added', value: '2023-03-05 (12 months ago)' },
      { label: 'Account tier', value: 'Strategic' },
    ]);
    expect(customerValues(['company:custom:tier'], sources)).toEqual({ 'customer:company:custom:tier': 'Strategic' });
  });

  it('a missing company leaves its fields out', () => {
    expect(customerFacts(['company:name', 'name'], { contact: CONTACT, conversation: CONVERSATION, company: null }, {}, NOW)).toEqual([
      { label: 'Name', value: 'Ada' },
    ]);
  });

  it('asks for the company only when a company field is on and the contact has one', async () => {
    const app = { getCompany: vi.fn().mockResolvedValue(COMPANY) };
    expect(await companyOf(app, 1, { ...CONTACT, company_id: 4 }, ['name', 'email'])).toBeNull();
    expect(await companyOf(app, 1, CONTACT, ['company:name'])).toBeNull();
    expect(app.getCompany).not.toHaveBeenCalled();
    expect(await companyOf(app, 1, { ...CONTACT, company_id: 4 }, ['company:name'])).toEqual(COMPANY);
    expect(app.getCompany).toHaveBeenCalledWith(1, 4);
  });

  it('treats a company that is gone as none, and fails the turn on other errors', async () => {
    const gone = { getCompany: vi.fn().mockRejectedValue(new AppApiError('Not Found', 404)) };
    expect(await companyOf(gone, 1, { ...CONTACT, company_id: 4 }, ['company:name'])).toBeNull();
    const down = { getCompany: vi.fn().mockRejectedValue(new AppApiError('Bad Gateway', 502)) };
    await expect(companyOf(down, 1, { ...CONTACT, company_id: 4 }, ['company:name'])).rejects.toThrow('Bad Gateway');
  });
});
