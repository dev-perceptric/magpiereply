// Why chats go to people, and the page that fixes it. A reason without one is a chat a person should have.
export const HANDOFF_REASONS = {
  missing_knowledge: { icon: 'i-lucide-book-open', fix: 'ai_agent_answers' },
  tool_failed: { icon: 'i-lucide-unplug', fix: 'ai_agent_connectors' },
  not_set_up: { icon: 'i-lucide-wrench', fix: 'ai_agent_tools' },
  team_rule: { icon: 'i-lucide-split', fix: 'ai_agent_escalation' },
  unreadable_file: { icon: 'i-lucide-paperclip', fix: 'ai_agent_deploy' },
  went_quiet: { icon: 'i-lucide-hourglass', fix: 'ai_agent_deploy' },
  reply_limit: { icon: 'i-lucide-repeat', fix: 'ai_agent_deploy' },
  spending_limit: { icon: 'i-lucide-wallet', fix: 'ai_agent_spend' },
  plan_limit: { icon: 'i-lucide-receipt', fix: 'billing_settings_index' },
  held_back: { icon: 'i-lucide-shield-alert', fix: 'ai_agent_answers' },
  asked_for_person: { icon: 'i-lucide-user', fix: null },
  upset_or_legal: { icon: 'i-lucide-scale', fix: null },
  other: { icon: 'i-lucide-ellipsis', fix: null },
};

// The groups of chats behind the numbers, as the agent service names them.
export const REPORT_GROUPS = [
  'handled',
  'solved',
  'handed_off',
  'reopened',
  'stayed_solved',
  'helped',
];

// Who finished the rated chats. Chats people handled alone aren't in Sessions, so they open the ratings report.
export const RATING_ROWS = [
  { key: 'solved', icon: 'i-lucide-bot' },
  { key: 'helped', icon: 'i-lucide-handshake' },
  { key: 'people', icon: 'i-lucide-users' },
];

export const REPORT_DAYS = ['7', '30', '90'];
