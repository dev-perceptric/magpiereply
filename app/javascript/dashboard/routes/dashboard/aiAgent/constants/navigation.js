import { PAGE_ICONS } from './pageIcons';

// The AI Agent menu: two top links, then groups of pages. The menu, the page titles and the
// Back and Next links all read the order and icons from here.
export const GET_STARTED = {
  name: 'ai_agent_get_started',
  key: 'GET_STARTED',
  icon: PAGE_ICONS.ai_agent_get_started,
};

export const AGENT = {
  name: 'ai_agent_agent',
  key: 'AGENT',
  icon: PAGE_ICONS.ai_agent_agent,
  section: 'agent',
};

export const GROUPS = [
  {
    key: 'TRAIN',
    icon: 'i-lucide-book-open',
    links: [
      {
        name: 'ai_agent_train_with_ai',
        key: 'TRAIN_WITH_AI',
        icon: PAGE_ICONS.ai_agent_train_with_ai,
      },
      {
        name: 'ai_agent_content',
        key: 'CONTENT',
        icon: PAGE_ICONS.ai_agent_content,
        badge: 'content',
        section: 'content',
      },
      {
        name: 'ai_agent_answers',
        key: 'ANSWERS',
        icon: PAGE_ICONS.ai_agent_answers,
        badge: 'answers',
      },
      {
        name: 'ai_agent_data',
        key: 'DATA',
        icon: PAGE_ICONS.ai_agent_data,
        section: 'data',
      },
      {
        name: 'ai_agent_connectors',
        key: 'CONNECTORS',
        icon: PAGE_ICONS.ai_agent_connectors,
        badge: 'connectors',
        subpages: [
          'ai_agent_connector_app',
          'ai_agent_connector_new',
          'ai_agent_connector',
        ],
      },
      {
        name: 'ai_agent_guidance',
        key: 'GUIDANCE',
        icon: PAGE_ICONS.ai_agent_guidance,
        section: 'guidance',
      },
      {
        name: 'ai_agent_observations',
        key: 'OBSERVATIONS',
        icon: PAGE_ICONS.ai_agent_observations,
        section: 'observations',
      },
      {
        name: 'ai_agent_saved_replies',
        key: 'SAVED_REPLIES',
        icon: PAGE_ICONS.ai_agent_saved_replies,
        section: 'saved_replies',
      },
      {
        name: 'ai_agent_glossary',
        key: 'GLOSSARY',
        icon: PAGE_ICONS.ai_agent_glossary,
        section: 'glossary',
      },
      {
        name: 'ai_agent_tools',
        key: 'TOOLS',
        icon: PAGE_ICONS.ai_agent_tools,
        section: 'tools',
      },
      {
        name: 'ai_agent_attributes',
        key: 'ATTRIBUTES',
        icon: PAGE_ICONS.ai_agent_attributes,
        section: 'attributes',
      },
      {
        name: 'ai_agent_escalation',
        key: 'ESCALATION',
        icon: PAGE_ICONS.ai_agent_escalation,
        section: 'escalation',
      },
      {
        name: 'ai_agent_procedures',
        key: 'PROCEDURES',
        icon: PAGE_ICONS.ai_agent_procedures,
        section: 'procedures',
        subpages: ['ai_agent_procedure'],
      },
    ],
  },
  {
    key: 'TEST',
    icon: 'i-lucide-flask-conical',
    links: [
      {
        name: 'ai_agent_tests',
        key: 'TESTS',
        icon: PAGE_ICONS.ai_agent_tests,
        badge: 'tests',
      },
      {
        name: 'ai_agent_playground',
        key: 'PLAYGROUND',
        icon: PAGE_ICONS.ai_agent_playground,
      },
    ],
  },
  { key: 'DEPLOY', icon: 'i-lucide-rocket' },
  {
    key: 'ANALYZE',
    icon: 'i-lucide-chart-no-axes-column',
    links: [
      {
        name: 'ai_agent_overview',
        key: 'OVERVIEW',
        icon: PAGE_ICONS.ai_agent_overview,
      },
      {
        name: 'ai_agent_sessions',
        key: 'SESSIONS',
        icon: PAGE_ICONS.ai_agent_sessions,
        subpages: ['ai_agent_session'],
      },
      {
        name: 'ai_agent_spend',
        key: 'SPEND',
        icon: PAGE_ICONS.ai_agent_spend,
      },
      {
        name: 'ai_agent_performance',
        key: 'PERFORMANCE',
        icon: PAGE_ICONS.ai_agent_performance,
      },
    ],
  },
];

// Each group has its own color, like a Notion database property, so a page's title tile
// tells at a glance which part of the agent you're in.
export const GROUP_TINTS = {
  TOP: 'bg-n-teal-3 text-n-teal-11',
  TRAIN: 'bg-n-teal-3 text-n-teal-11',
  TEST: 'bg-n-amber-3 text-n-amber-11',
  DEPLOY: 'bg-n-iris-3 text-n-iris-11',
  ANALYZE: 'bg-n-violet-3 text-n-violet-11',
};

// Every page the menu links to, in menu order, with its group. Deploy pages are per channel,
// so they sit outside this list.
export const PAGE_ORDER = [
  { ...GET_STARTED, group: 'TOP' },
  { ...AGENT, group: 'TOP' },
  ...GROUPS.flatMap(group =>
    (group.links ?? []).map(link => ({ ...link, group: group.key }))
  ),
];

const voicePage = (page, key, group, more = {}) => ({
  name: `ai_agent_voice_${page}`,
  key,
  icon: PAGE_ICONS[`ai_agent_voice_${page}`],
  group,
  ...more,
});
// A voice agent's own menu. It's trained apart from the chat agent, so it has its own pages.
export const VOICE_PAGES = [
  voicePage('agent', 'AGENT', 'TOP'),
  voicePage('library', 'VOICE', 'TRAIN'),
  voicePage('languages', 'LANGUAGES', 'TRAIN'),
  voicePage('content', 'CONTENT', 'TRAIN'),
  voicePage('procedures', 'PROCEDURES', 'TRAIN'),
  voicePage('connectors', 'CONNECTORS', 'TRAIN'),
  voicePage('transfers', 'TRANSFERS', 'TRAIN'),
  voicePage('settings', 'CALL_SETTINGS', 'DEPLOY'),
  voicePage('numbers', 'PHONE_NUMBERS', 'DEPLOY'),
  voicePage('calls', 'CALLS', 'ANALYZE', {
    subpages: ['ai_agent_voice_call'],
  }),
];

// The menu entry a page belongs to; a subpage such as one procedure belongs to its list.
export const navEntryFor = routeName =>
  [...PAGE_ORDER, ...VOICE_PAGES].find(
    page => page.name === routeName || page.subpages?.includes(routeName)
  );

export const LINK_CLASSES =
  'flex items-center gap-2.5 px-2 h-8 rounded-md text-body-main text-n-slate-11 transition-[background-color,color,transform] duration-150 active:scale-[0.98] hover:bg-n-alpha-1 hover:text-n-slate-12 focus-visible:outline focus-visible:outline-2 focus-visible:outline-n-teal-9';
export const ACTIVE_LINK_CLASSES = 'bg-n-teal-3 !text-n-teal-11 font-medium';

// The current page's menu icon takes its group's color.
export const GROUP_ICON_COLORS = {
  TOP: 'text-n-teal-11',
  TRAIN: 'text-n-teal-11',
  TEST: 'text-n-amber-11',
  DEPLOY: 'text-n-iris-11',
  ANALYZE: 'text-n-violet-11',
};
