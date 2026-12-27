import en from 'dashboard/i18n/locale/en/aiAgent.json';
import { TRAIN_SECTIONS } from '../constants/trainSections';
import { OUTCOMES } from '../constants/turns';
import { TOOLS } from '../constants/tools';
import { AGENT_MODELS, COSTS, EFFORTS } from '../constants/agentSettings';
import {
  MAX_PERSONA,
  MAX_COMPANY_SUMMARY,
  MIN_STEPS,
  MAX_AGENT_STEPS,
} from '../constants/limits';

describe('Agent and Tools constants', () => {
  it('adds the agent and tools Train sections', () => {
    expect(TRAIN_SECTIONS.agent).toEqual({
      key: 'AGENT',
      icon: 'i-lucide-bot',
    });
    expect(TRAIN_SECTIONS.tools).toEqual({
      key: 'TOOLS',
      icon: 'i-lucide-wrench',
    });
  });

  it('mirrors the agent limits', () => {
    expect([
      MAX_PERSONA,
      MAX_COMPANY_SUMMARY,
      MIN_STEPS,
      MAX_AGENT_STEPS,
    ]).toEqual([500, 1000, 2, 10]);
  });

  it('lists efforts, costs and models', () => {
    expect(EFFORTS).toEqual(['low', 'medium', 'high']);
    expect(COSTS).toEqual({
      moderation: 0.0002,
      message_review: 0.001,
      tool_review: 0.001,
      effort_medium: 0.0005,
      effort_high: 0.002,
      raise_effort: 0.001,
    });
    expect(AGENT_MODELS).toEqual([
      { job: 'REPLIES', model: 'Claude Sonnet 5.5' },
      { job: 'RULES', model: 'Claude Haiku 5.5' },
      { job: 'FACT_CHECK', model: 'Claude Haiku 5.5' },
      { job: 'SEARCH', model: 'Voyage 3.5' },
    ]);
  });

  it('describes every tool in agent order, locking hand-off', () => {
    expect(TOOLS.map(tool => tool.name)).toEqual([
      'list_recent_charges',
      'stripe_billing',
      'propose_refund',
      'confirm_refund',
      'shopify_orders',
      'send_verification_code',
      'transfer_to_human',
      'start_procedure',
      'call_linear',
    ]);
    expect(TOOLS.filter(tool => tool.locked).map(tool => tool.name)).toEqual([
      'transfer_to_human',
    ]);
    expect(TOOLS.find(tool => tool.name === 'propose_refund')).toMatchObject({
      icon: 'i-lucide-undo-2',
      source: 'app',
      app: 'stripe',
      stepTool: 'stripe',
    });
    expect(TOOLS.find(tool => tool.name === 'call_linear')).toMatchObject({
      app: 'linear',
      stepTool: 'linear',
    });
  });
});

describe('Turn outcome constants', () => {
  it('shows a failed turn in ruby', () => {
    expect(OUTCOMES.failed).toEqual({ key: 'failed', color: 'ruby' });
  });

  it('has copy for every outcome the agent records', () => {
    const outcomes = [
      'replied',
      'drafted',
      'held_back',
      'handed_off',
      'rule_hand_off',
      'monthly_limit',
      'plan_limit',
      'conversation_cap',
      'budget_stop',
      'no_reply',
      'failed',
    ];
    expect(Object.keys(OUTCOMES)).toEqual(outcomes);
    outcomes.forEach(outcome => {
      expect(en.AI_AGENT.TURNS.OUTCOME[OUTCOMES[outcome].key]).toBeTruthy();
    });
  });
});
