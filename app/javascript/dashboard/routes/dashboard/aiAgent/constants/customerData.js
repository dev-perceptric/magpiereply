// Built-in fields that come from the conversation, so a contact alone never has them.
export const BROWSER_FIELD_KEYS = [
  'browser',
  'browser_version',
  'os',
  'browser_language',
  'referer',
];

// Built-in contact fields MagpieReply fills in itself, so no visitor can type them.
export const SYSTEM_FIELD_KEYS = ['signed_up', 'last_seen'];

// The Data table's groups, in order: where each field's value comes from.
export const FIELD_GROUPS = [
  { key: 'people', icon: 'i-lucide-user-round' },
  { key: 'company', icon: 'i-lucide-building-2' },
  { key: 'visit', icon: 'i-lucide-monitor' },
];

// The group of a built-in field, by where the agent reads it.
export const GROUP_OF_SOURCE = {
  contact: 'people',
  company: 'company',
  conversation: 'visit',
};

// An icon for each field format: the custom attribute display types.
export const FORMAT_ICONS = {
  text: 'i-lucide-type',
  number: 'i-lucide-hash',
  currency: 'i-lucide-banknote',
  percent: 'i-lucide-percent',
  link: 'i-lucide-link',
  date: 'i-lucide-calendar',
  list: 'i-lucide-list',
  checkbox: 'i-lucide-square-check',
};

// Who can set a field's value. Only a custom people field can change between
// anyone and locked; the rest are fixed by where the value comes from.
export const SETTERS = {
  customer: 'i-lucide-user-pen',
  system: 'i-lucide-sparkles',
  browser: 'i-lucide-monitor',
  team: 'i-lucide-users',
  anyone: 'i-lucide-globe',
  locked: 'i-lucide-shield-check',
};

export const FIELD_FILTERS = ['all', 'on', 'off'];

// How the Tests tab marks each field for the picked contact.
export const READ_STATUSES = {
  sent: { icon: 'i-lucide-circle-check', tone: 'bg-n-teal-3 text-n-teal-11' },
  unchecked: {
    icon: 'i-lucide-shield-alert',
    tone: 'bg-n-amber-3 text-n-amber-11',
  },
  empty: {
    icon: 'i-lucide-circle-dashed',
    tone: 'bg-n-alpha-2 text-n-slate-11',
  },
  visit: { icon: 'i-lucide-monitor', tone: 'bg-n-alpha-2 text-n-slate-11' },
  off: { icon: 'i-lucide-power-off', tone: 'bg-n-alpha-2 text-n-slate-11' },
};
