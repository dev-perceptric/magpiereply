import { describe, expect, test } from 'vitest';
import type { Condition, ConditionOp, EscalationRule } from '../src/train/types.js';
import { CHANNEL_NAMES, describeCondition, firstMatch, type TurnFacts } from '../src/train/escalation.js';

const FACTS: TurnFacts = {
  'attribute:urgency': 'Urgent',
  'attribute:sentiment': 'Angry',
  'customer:country': 'Canada',
  'customer:custom:mrr': '1200',
  'customer:signed_up': '2026-01-05',
  'customer:email': null,
  channel: 'Channel::WebWidget',
};

const LABELS = { 'attribute:urgency': 'Urgency', 'customer:country': 'Country' };

const cond = (field: string, op: ConditionOp, value: string): Condition => ({ field, op, value });
const rule = (id: string, conditions: Condition[], enabled = true): EscalationRule => ({
  id,
  name: id,
  enabled,
  conditions,
  action: { kind: 'hand_off', team_id: 3, priority: 'high' },
});
const winner = (rules: EscalationRule[], facts: TurnFacts = FACTS) => firstMatch(rules, facts, LABELS).rule?.id ?? null;

describe('firstMatch', () => {
  test('the first rule whose conditions all match wins', () => {
    const rules = [
      rule('a', [cond('attribute:urgency', 'is', 'High')]),
      rule('b', [cond('attribute:urgency', 'is', 'urgent'), cond('customer:country', 'contains', 'can')]),
      rule('c', []),
    ];
    expect(firstMatch(rules, FACTS, LABELS).rule).toMatchObject({
      id: 'b',
      action: { kind: 'hand_off', team_id: 3, priority: 'high' },
      because: 'Urgency is urgent and Country contains can',
    });
  });

  test('is and is_not trim and ignore case', () => {
    expect(winner([rule('a', [cond('customer:country', 'is', '  CANADA ')])])).toBe('a');
    expect(winner([rule('a', [cond('customer:country', 'is_not', 'canada')])])).toBeNull();
    expect(winner([rule('a', [cond('customer:country', 'is_not', 'peru')])])).toBe('a');
  });

  test('numbers and dates compare by value', () => {
    expect(winner([rule('a', [cond('customer:custom:mrr', 'greater_than', '999')])])).toBe('a');
    expect(winner([rule('a', [cond('customer:custom:mrr', 'less_than', '999')])])).toBeNull();
    expect(winner([rule('a', [cond('customer:signed_up', 'less_than', '2026-02-01')])])).toBe('a');
    expect(winner([rule('a', [cond('customer:signed_up', 'greater_than', '2026-02-01')])])).toBeNull();
    expect(winner([rule('a', [cond('customer:country', 'greater_than', '5')])])).toBeNull();
    expect(winner([rule('a', [cond('customer:custom:mrr', 'greater_than', '2026-01-01')])])).toBeNull();
  });

  test('a missing value only matches is_not', () => {
    expect(winner([rule('a', [cond('customer:email', 'is', '')])])).toBeNull();
    expect(winner([rule('a', [cond('customer:email', 'contains', 'x')])])).toBeNull();
    expect(winner([rule('a', [cond('customer:email', 'greater_than', '1')])])).toBeNull();
    expect(winner([rule('a', [cond('customer:email', 'is_not', 'x@y.z')])])).toBe('a');
  });

  test('a condition on an unknown field never matches and is reported', () => {
    expect(firstMatch([rule('a', [cond('attribute:deleted', 'is', 'Yes')])], FACTS, LABELS)).toEqual({
      rule: null,
      skipped: [{ id: 'a', name: 'a', unknownFields: ['attribute:deleted'] }],
    });
    expect(firstMatch([rule('a', [cond('attribute:deleted', 'is_not', 'Yes')])], FACTS, LABELS).rule).toBeNull();
  });

  test('a skipped rule does not stop a later rule from winning', () => {
    const result = firstMatch(
      [rule('a', [cond('attribute:gone', 'is', 'x')]), rule('b', [cond('attribute:urgency', 'is', 'urgent')])],
      FACTS,
      LABELS,
    );
    expect(result.rule?.id).toBe('b');
    expect(result.skipped).toEqual([{ id: 'a', name: 'a', unknownFields: ['attribute:gone'] }]);
  });

  test('disabled rules are passed over', () => {
    expect(winner([rule('a', [cond('attribute:urgency', 'is', 'urgent')], false)])).toBeNull();
    expect(firstMatch([rule('a', [cond('attribute:gone', 'is', 'x')], false)], FACTS, LABELS).skipped).toEqual([]);
  });

  test('a rule with no conditions matches', () => {
    expect(winner([rule('c', [])])).toBe('c');
  });
});

describe('describeCondition', () => {
  test('uses labels and readable operator words', () => {
    expect(describeCondition(cond('attribute:urgency', 'is', 'Urgent'), LABELS)).toBe('Urgency is Urgent');
    expect(describeCondition(cond('attribute:urgency', 'is_not', 'Low'), LABELS)).toBe('Urgency is not Low');
    expect(describeCondition(cond('customer:country', 'contains', 'can'), LABELS)).toBe('Country contains can');
    expect(describeCondition(cond('customer:custom:mrr', 'greater_than', '5'), { 'customer:custom:mrr': 'MRR' })).toBe('MRR is more than 5');
    expect(describeCondition(cond('customer:custom:mrr', 'less_than', '5'), { 'customer:custom:mrr': 'MRR' })).toBe('MRR is less than 5');
  });

  test('falls back to the field name when the label is missing', () => {
    expect(describeCondition(cond('attribute:plan', 'is', 'Pro'), {})).toBe('attribute:plan is Pro');
  });

  test('channel values read as their names', () => {
    expect(describeCondition(cond('channel', 'is', 'Channel::WebWidget'), {})).toBe('Channel is Website');
    expect(describeCondition(cond('channel', 'is_not', 'Channel::TwilioSms'), {})).toBe('Channel is not SMS (Twilio)');
    expect(describeCondition(cond('channel', 'is', 'Channel::Mystery'), {})).toBe('Channel is Channel::Mystery');
    expect(CHANNEL_NAMES['Channel::TwitterProfile']).toBe('X');
  });
});
