// The parts of the setup AI can draft, in the order the review shows them.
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
];

// Which section each page drafts, by route name. Pages that aren't here get no Draft with AI.
export const DRAFT_PAGES = {
  ai_agent_agent: 'agent',
  ai_agent_guidance: 'guidance',
  ai_agent_observations: 'observations',
  ai_agent_saved_replies: 'saved_replies',
  ai_agent_glossary: 'glossary',
  ai_agent_escalation: 'escalation',
  ai_agent_procedures: 'procedures',
  ai_agent_tests: 'tests',
};

// The page that shows each section. Name, tone and length are on the Agent page too.
export const SECTION_ROUTES = {
  basics: 'ai_agent_agent',
  ...Object.fromEntries(
    Object.entries(DRAFT_PAGES).map(([route, section]) => [section, route])
  ),
};

// The Label color for what a draft does to an item.
export const OP_COLORS = { add: 'teal', update: 'amber', remove: 'ruby' };

// Where a draft came from.
export const SOURCE_ICONS = {
  page: 'i-lucide-file-text',
  article: 'i-lucide-file-text',
  conversation: 'i-lucide-messages-square',
  turn: 'i-lucide-message-square',
  request: 'i-lucide-sparkles',
};

// What made a change set: Build my agent, Draft with AI, Ask AI or a connected AI app.
export const ORIGIN_ICONS = {
  build: 'i-lucide-hammer',
  draft: 'i-lucide-wand-sparkles',
  ask: 'i-lucide-sparkles',
  mcp: 'i-lucide-plug-zap',
};

export const BUILD_POLL_MS = 5000;
export const ANSWERS_POLL_MS = 5000;
export const DRAFT_POLL_MS = 2000;
export const DRAFT_POLL_LIMIT_MS = 180_000;
// The most characters in an Ask AI request or in the notes for a draft.
export const MAX_REQUEST = 1000;
