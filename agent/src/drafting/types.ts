import type {
  Basics,
  EscalationGuideline,
  GlossaryItem,
  GuidanceItem,
  Observation,
  Procedure,
  SavedReply,
} from '../train/types.js';

// What AI drafting may write. Every AI result is a change set: proposed changes that wait until a person keeps or drops them.

// AI never touches customer_data, attributes or tools.
export const AI_SECTIONS = [
  'basics',
  'agent',
  'guidance',
  'observations',
  'saved_replies',
  'glossary',
  'escalation',
  'procedures',
  'tests',
] as const;
export type AiSection = (typeof AI_SECTIONS)[number];

// Sections whose changes are lists of items with ids. `escalation` here means only its guidance lines.
export const ITEM_SECTIONS = [
  'guidance',
  'observations',
  'saved_replies',
  'glossary',
  'escalation',
  'procedures',
] as const satisfies readonly AiSection[];
export type ItemSection = (typeof ITEM_SECTIONS)[number];

// Single-value sections: their changes are updates with item_id null and a partial value.
export const SINGLE_SECTIONS = ['basics', 'agent'] as const satisfies readonly AiSection[];

export const CHANGE_OPS = ['add', 'update', 'remove'] as const;
export type ChangeOp = (typeof CHANGE_OPS)[number];

export const ORIGINS = ['build', 'draft', 'ask', 'mcp'] as const;
export type Origin = (typeof ORIGINS)[number];

// The builder and Draft with AI read untrusted text, so they only add (plus persona, summary and basics updates).
export const ORIGIN_OPS: Record<Origin, Record<ChangeOp, readonly AiSection[]>> = {
  build: { add: AI_SECTIONS, update: ['agent', 'basics'], remove: [] },
  draft: { add: AI_SECTIONS, update: ['agent'], remove: [] },
  ask: { add: AI_SECTIONS, update: AI_SECTIONS, remove: AI_SECTIONS },
  mcp: { add: AI_SECTIONS, update: AI_SECTIONS, remove: AI_SECTIONS },
};

// The only agent fields a change may set. Effort, steps, moderation and the reviews stay hand-made.
export const AI_AGENT_FIELDS = ['persona', 'company_summary'] as const;
export type AiAgentField = (typeof AI_AGENT_FIELDS)[number];

export const MAX_CHANGES_PER_SET = 200;
export const PENDING_LIMIT = 500;
export const MAX_REQUEST = 1000;

export const SOURCE_KINDS = ['page', 'article', 'conversation', 'turn', 'request'] as const;
export type ChangeSource = {
  kind: (typeof SOURCE_KINDS)[number];
  title: string;
  url: string | null;
  conversation_id: number | null;
  turn_id: number | null;
};

export type PastConversation = {
  id: number;
  messages: { role: 'customer' | 'agent'; content: string }[];
};

// What the brain and the MCP server send.
export type ProposedChange = {
  section: AiSection;
  op: ChangeOp;
  item_id: string | null;
  value: unknown;
  reason: string;
  sources: ChangeSource[];
  conflicts_with: string[];
};

export type ChangeConflict = { item_id: string; title: string; reason: string };
export type ChangeStatus = 'pending' | 'kept' | 'dropped';

export type Change = {
  id: number;
  set_id: number;
  position: number;
  section: AiSection;
  op: ChangeOp;
  item_id: string | null;
  value: unknown;
  before: unknown;
  reason: string;
  sources: ChangeSource[];
  conflicts: ChangeConflict[];
  status: ChangeStatus;
  decided_by: string | null;
  decided_at: string | null;
};

export type SetStatus = 'working' | 'ready' | 'failed';
export type SetStage = 'reading' | 'drafting';

export type ChangeSetSummary = {
  id: number;
  origin: Origin;
  section: AiSection | null;
  request: string | null;
  turn_id: number | null;
  status: SetStatus;
  stage: SetStage | null;
  error: string | null;
  dropped: number;
  // What a build couldn't draft.
  missed_sections: AiSection[];
  created_by: string | null;
  created_at: string;
  finished_at: string | null;
  cost_usd: string;
  counts: { pending: number; kept: number; dropped: number };
};

// The draft values of the AI sections, as the brain reads them.
export type AiTrain = {
  basics: Basics;
  agent: { persona: string; company_summary: string };
  guidance: GuidanceItem[];
  observations: Observation[];
  saved_replies: SavedReply[];
  glossary: GlossaryItem[];
  escalation: EscalationGuideline[];
  procedures: Procedure[];
  tests: { question: string }[];
};
