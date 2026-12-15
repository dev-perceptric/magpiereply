import { describe, expect, it } from 'vitest';
import type { AppConversation } from '../src/chatwoot.js';
import { CUSTOMER_FIELDS, customerFacts, customerValues, MAX_FACTS, type AppContact } from '../src/train/customer-data.js';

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

describe('customerFacts', () => {
  it('follows the enabled order and labels', () => {
    expect(customerFacts(['country', 'name', 'custom:plan'], CONTACT, CONVERSATION, { plan: 'Plan' })).toEqual([
      { label: 'Country', value: 'Canada' },
      { label: 'Name', value: 'Ada' },
      { label: 'Plan', value: 'Pro' },
    ]);
  });

  it('leaves out empty values and cuts long ones', () => {
    const contact = { ...CONTACT, email: '', phone_number: null, custom_attributes: { notes: 'x'.repeat(500), plan: { nested: true } } };
    const facts = customerFacts(['email', 'phone_number', 'custom:notes', 'custom:plan'], contact, CONVERSATION, {});
    expect(facts).toEqual([{ label: 'notes', value: `${'x'.repeat(199)}…` }]);
    expect(JSON.stringify(facts)).not.toContain('null');
  });

  it('never splits an emoji when it cuts a value', () => {
    const contact = { ...CONTACT, custom_attributes: { notes: `${'x'.repeat(198)}😀tail` } };
    const [fact] = customerFacts(['custom:notes'], contact, CONVERSATION, {}) as [{ label: string; value: string }];
    expect(fact.value).toBe(`${'x'.repeat(198)}😀…`);
    expect(JSON.stringify(fact)).not.toMatch(/\\ud[89ab]/i);
    expect(Array.from(fact.value)).toHaveLength(200);
  });

  it('never splits an emoji when it cuts a label', () => {
    const [fact] = customerFacts(['custom:k'], { ...CONTACT, custom_attributes: { k: 'v' } }, CONVERSATION, { k: `${'L'.repeat(59)}😀more` }) as [{ label: string; value: string }];
    expect(fact.label).toBe(`${'L'.repeat(59)}😀`);
  });

  it('counts an emoji as one character when it decides whether to cut', () => {
    const value = '😀'.repeat(200);
    const [fact] = customerFacts(['custom:k'], { ...CONTACT, custom_attributes: { k: value } }, CONVERSATION, {}) as [{ label: string; value: string }];
    expect(fact.value).toBe(value);
  });

  it('cuts a long custom attribute label to 60 characters', () => {
    const facts = customerFacts(['custom:long'], { ...CONTACT, custom_attributes: { long: 'v' } }, CONVERSATION, { long: 'L'.repeat(100) });
    expect(facts).toEqual([{ label: 'L'.repeat(60), value: 'v' }]);
  });

  it('reads browser details from the conversation', () => {
    expect(customerFacts(['browser', 'os'], CONTACT, CONVERSATION, {})).toEqual([
      { label: 'Browser', value: 'Firefox' },
      { label: 'Operating system', value: 'macOS' },
    ]);
  });

  it('formats dates and reads text, numbers and booleans', () => {
    const contact = { ...CONTACT, custom_attributes: { seats: 3, vip: true } };
    expect(customerFacts(['signed_up', 'custom:seats', 'custom:vip'], contact, CONVERSATION, {})).toEqual([
      { label: 'Signed up', value: '2024-01-05' },
      { label: 'seats', value: '3' },
      { label: 'vip', value: 'true' },
    ]);
  });

  it('works with no contact', () => {
    expect(customerFacts(['name', 'browser'], null, CONVERSATION, {})).toEqual([{ label: 'Browser', value: 'Firefox' }]);
  });

  it('sends 30 facts at most', () => {
    const keys = Array.from({ length: 40 }, (_, index) => `k${index}`);
    const custom = Object.fromEntries(keys.map(key => [key, 'v']));
    const facts = customerFacts(keys.map(key => `custom:${key}`), { ...CONTACT, custom_attributes: custom }, CONVERSATION, {});
    expect(facts).toHaveLength(MAX_FACTS);
  });
});

describe('customerValues', () => {
  it('has every enabled key, with null for a missing value', () => {
    expect(customerValues(['name', 'email', 'custom:plan'], { ...CONTACT, email: '' }, CONVERSATION)).toEqual({
      'customer:name': 'Ada',
      'customer:email': null,
      'customer:custom:plan': 'Pro',
    });
  });
});

describe('CUSTOMER_FIELDS', () => {
  it('lists the 14 built-in fields', () => {
    expect(CUSTOMER_FIELDS.map(field => field.key)).toHaveLength(14);
  });
});
