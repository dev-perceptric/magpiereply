import type { FieldType } from './customer-data.js';
// The Train sections as stored and sent. JSON keys are snake_case.

export const SECTIONS = [
  'basics',
  'guidance',
  'customer_data',
  'attributes',
  'escalation',
  'procedures',
  'observations',
  'saved_replies',
  'glossary',
  'agent',
  'tools',
] as const;
export type SectionName = (typeof SECTIONS)[number];
export const TOOL_NAMES = [
  'list_recent_charges',
  'stripe_billing',
  'propose_refund',
  'confirm_refund',
  'shopify_orders',
  'send_verification_code',
  'transfer_to_human',
  'start_procedure',
  'call_linear',
] as const;
export type ToolName = (typeof TOOL_NAMES)[number];
// The label Magpie applies on every hand-off.
export const NEEDS_HUMAN = 'needs-human';
export type TrainState = 'draft' | 'live';

export type Basics = {
  name: string;
  tone: 'warm' | 'neutral' | 'formal';
  length: 'short' | 'standard' | 'long';
};
export type GuidanceCategory =
  | 'communication_style'
  | 'clarification'
  | 'content_sources'
  | 'spam'
  | 'other';
export type GuidanceWeight = 'low' | 'medium' | 'high';
export type PolicyLinkKind = 'needs' | 'overrides' | 'never_with' | 'also_apply';
export type PolicyLink = { kind: PolicyLinkKind; target: string };
export type GuidanceItem = {
  id: string;
  category: GuidanceCategory;
  title: string;
  text: string;
  enabled: boolean;
  when: string;
  weight: GuidanceWeight;
  priority: number;
  labels: string[];
  links: PolicyLink[];
  observation_ids: string[];
  saved_reply_ids: string[];
  raise_effort: boolean;
  review_tools: boolean;
};
export type Observation = {
  id: string;
  title: string;
  condition: string;
  enabled: boolean;
};
export type SavedReply = {
  id: string;
  text: string;
  observation_ids: string[];
  enabled: boolean;
};
export type GlossaryItem = {
  id: string;
  term: string;
  meaning: string;
  synonyms: string[];
  enabled: boolean;
};
// enabled: built-in keys, `custom:<attribute_key>` or `company:custom:<attribute_key>`. fields: each team field's name,
// description and type, filled by Rails. labels: display names for custom keys, from drafts saved before fields existed.
export type CustomerData = {
  enabled: string[];
  labels: Record<string, string>;
  fields: Record<string, { label: string; description: string; type: FieldType }>;
};
export type AttributeValue = { name: string; description: string };
export type AttributePurpose =
  | 'escalation'
  | 'routing'
  | 'filtering'
  | 'reporting';
export type ConversationAttribute = {
  key: string;
  name: string;
  description: string;
  purpose: AttributePurpose;
  values: AttributeValue[];
  enabled: boolean;
};
export type ConditionOp =
  | 'is'
  | 'is_not'
  | 'contains'
  | 'greater_than'
  | 'less_than';
export type Condition = { field: string; op: ConditionOp; value: string }; // field: attribute:<key> | customer:<key> | channel
export type RuleAction =
  | {
      kind: 'hand_off';
      team_id: number | null;
      priority: 'low' | 'medium' | 'high' | 'urgent' | null;
    }
  | { kind: 'stay_silent' };
export type EscalationRule = {
  id: string;
  name: string;
  enabled: boolean;
  conditions: Condition[];
  action: RuleAction;
};
export type EscalationGuideline = {
  id: string;
  text: string;
  enabled: boolean;
};
export type StepKind =
  | 'instruction'
  | 'tool'
  | 'condition'
  | 'hand_off'
  | 'end';
export type StepTool = 'stripe' | 'linear' | 'hubspot' | 'shopify';
export type Step = {
  id: string;
  kind: StepKind;
  text: string;
  tool?: StepTool;
  team?: string;
  then?: Step[];
  otherwise?: Step[];
};
export type Procedure = {
  id: string;
  title: string;
  when: string;
  steps: Step[];
  enabled: boolean;
  inbox_ids: number[] | 'all';
};

export type AgentSettings = {
  persona: string;
  company_summary: string;
  effort: 'low' | 'medium' | 'high';
  max_steps: number;
  moderation: 'off' | 'on';
  message_review: boolean;
  tool_review: boolean;
};
export type ToolSettings = { consequential: ToolName[] };

export type SectionValues = {
  basics: Basics;
  guidance: { items: GuidanceItem[] };
  customer_data: CustomerData;
  attributes: { items: ConversationAttribute[] };
  escalation: { rules: EscalationRule[]; guidance: EscalationGuideline[] };
  procedures: { items: Procedure[] };
  observations: { items: Observation[] };
  saved_replies: { items: SavedReply[] };
  glossary: { items: GlossaryItem[] };
  agent: AgentSettings;
  tools: ToolSettings;
};

export const DEFAULTS: SectionValues = {
  basics: { name: 'Magpie', tone: 'neutral', length: 'standard' },
  guidance: { items: [] },
  customer_data: {
    enabled: ['name', 'email', 'city', 'country', 'browser_language'],
    labels: {},
    fields: {},
  },
  attributes: { items: [] },
  escalation: { rules: [], guidance: [] },
  procedures: { items: [] },
  observations: { items: [] },
  saved_replies: { items: [] },
  glossary: { items: [] },
  agent: {
    persona: '',
    company_summary: '',
    effort: 'low',
    max_steps: 6,
    moderation: 'off',
    message_review: false,
    tool_review: false,
  },
  tools: { consequential: ['propose_refund'] },
};
