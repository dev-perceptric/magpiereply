import { describe, expect, it } from 'vitest';
import { checkProcedure, proceduresFor } from '../src/train/procedures.js';
import type { Procedure, Step } from '../src/train/types.js';

const step = (id: string, kind: Step['kind'], text: string, extra: Partial<Step> = {}): Step => ({ id, kind, text, ...extra });
const REFUND: Procedure = { id: 'refund-request', title: 'Refund request', when: 'A customer asks for a refund', steps: [], enabled: true, inbox_ids: 'all' };

describe('checkProcedure', () => {
  it('lists each broken step', () => {
    const procedure = {
      ...REFUND,
      steps: [
        step('s1', 'tool', 'Find the charge', { tool: 'stripe' }),
        step('s2', 'hand_off', 'Needs approval', { team: 'Legal' }),
        step('s3', 'condition', 'Older than 30 days', { then: [] }),
        step('s4', 'instruction', ''),
      ],
    };
    expect(checkProcedure(procedure, { providers: [], teams: ['billing'] })).toEqual([
      { stepId: 's1', message: 'Connect Stripe to use this step.' },
      { stepId: 's2', message: 'There is no team called Legal.' },
      { stepId: 's3', message: 'Add at least one step for when this is true.' },
      { stepId: 's4', message: 'Write what Magpie should do in this step.' },
    ]);
  });

  it('finds problems in nested steps, ignores an empty end step and matches teams case-insensitively', () => {
    const procedure = {
      ...REFUND,
      steps: [
        step('c', 'condition', 'Old charge', {
          then: [step('t', 'tool', 'Look it up'), step('h', 'hand_off', 'Escalate', { team: 'Billing' })],
          otherwise: [step('e', 'end', ''), step('n', 'instruction', '  ')],
        }),
      ],
    };
    expect(checkProcedure(procedure, { providers: ['stripe'], teams: ['billing'] })).toEqual([
      { stepId: 't', message: 'Pick the app Magpie should look in.' },
      { stepId: 'n', message: 'Write what Magpie should do in this step.' },
    ]);
  });

  it('is clean for a connected provider', () => {
    const procedure = { ...REFUND, steps: [step('s1', 'tool', 'Find the charge', { tool: 'stripe' })] };
    expect(checkProcedure(procedure, { providers: ['stripe'], teams: [] })).toEqual([]);
  });
});

describe('proceduresFor', () => {
  it('keeps the ones for this inbox', () => {
    const items = [{ ...REFUND, id: 'all', inbox_ids: 'all' as const }, { ...REFUND, id: 'web', inbox_ids: [1] }, { ...REFUND, id: 'off', enabled: false, inbox_ids: 'all' as const }];
    expect(proceduresFor(items, 2).map(p => p.id)).toEqual(['all']);
    expect(proceduresFor(items, 1).map(p => p.id)).toEqual(['all', 'web']);
    expect(proceduresFor(items, null).map(p => p.id)).toEqual(['all', 'web']);
  });
});
