// Policy categories in page order, each with its icon.
export const POLICY_CATEGORIES = [
  { key: 'communication_style', icon: 'i-lucide-message-circle' },
  { key: 'clarification', icon: 'i-lucide-circle-help' },
  { key: 'content_sources', icon: 'i-lucide-library' },
  { key: 'spam', icon: 'i-lucide-shield-alert' },
  { key: 'other', icon: 'i-lucide-ellipsis' },
];

export const POLICY_CATEGORY_ICONS = Object.fromEntries(
  POLICY_CATEGORIES.map(category => [category.key, category.icon])
);
