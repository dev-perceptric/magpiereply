// The Train sections as stored and sent. JSON keys are snake_case.

export const SECTIONS = [
  'basics',
  'guidance',
  'customer_data',
  'attributes',
  'escalation',
  'procedures',
] as const;
export type SectionName = (typeof SECTIONS)[number];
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
export type GuidanceItem = {
  id: string;
  category: GuidanceCategory;
  title: string;
  text: string;
  enabled: boolean;
};
// enabled: built-in keys, or `custom:<attribute_key>`; labels: display names for the custom keys, filled by Rails.
export type CustomerData = {
  enabled: string[];
  labels: Record<string, string>;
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

export type SectionValues = {
  basics: Basics;
  guidance: { items: GuidanceItem[] };
  customer_data: CustomerData;
  attributes: { items: ConversationAttribute[] };
  escalation: { rules: EscalationRule[]; guidance: EscalationGuideline[] };
  procedures: { items: Procedure[] };
};

export const DEFAULTS: SectionValues = {
  basics: { name: 'Magpie', tone: 'neutral', length: 'standard' },
  guidance: { items: [] },
  customer_data: {
    enabled: ['name', 'email', 'city', 'country', 'browser_language'],
    labels: {},
  },
  attributes: { items: [] },
  escalation: { rules: [], guidance: [] },
  procedures: { items: [] },
};
