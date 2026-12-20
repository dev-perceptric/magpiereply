import { describe, expect, it } from 'vitest';
import { parseSection } from '../src/train/schemas.js';
import { DEFAULTS } from '../src/train/types.js';

describe('agent section', () => {
  it('fills defaults for a missing agent section', () => {
    expect(parseSection('agent', {})).toEqual({ ok: true, value: DEFAULTS.agent });
    expect(DEFAULTS.agent).toEqual({ persona: '', company_summary: '', effort: 'low', max_steps: 6, moderation: 'off', message_review: false, tool_review: false });
  });
  it('refuses max steps out of range', () => {
    expect(parseSection('agent', { max_steps: 11 })).toEqual({ ok: false, error: 'Max steps runs from 2 to 10.' });
  });
  it('refuses a long persona', () => {
    expect(parseSection('agent', { persona: 'x'.repeat(501) })).toEqual({ ok: false, error: 'The persona can be 500 characters at most.' });
  });
});

describe('tools section', () => {
  it('defaults to checking refunds', () => {
    expect(DEFAULTS.tools).toEqual({ consequential: ['propose_refund'] });
  });
  it('refuses a check on hand-off', () => {
    expect(parseSection('tools', { consequential: ['transfer_to_human'] }))
      .toEqual({ ok: false, error: "Handing off to a person can't wait for a check." });
  });
  it('refuses an unknown or repeated tool', () => {
    expect(parseSection('tools', { consequential: ['delete_account'] }).ok).toBe(false);
    expect(parseSection('tools', { consequential: ['propose_refund', 'propose_refund'] }))
      .toEqual({ ok: false, error: 'A tool is listed twice.' });
  });
});

describe('policy switches', () => {
  it('default to off on an older policy', () => {
    const item = { id: 'a', category: 'other', title: 'T', text: 'Do it.', enabled: true };
    const r = parseSection('guidance', { items: [item] });
    expect(r.ok && r.value.items[0]).toMatchObject({ raise_effort: false, review_tools: false });
  });
});
