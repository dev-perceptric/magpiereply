// How each turn ended: the label key under AI_AGENT.TURNS.OUTCOME and the Label color.
export const OUTCOMES = {
  replied: { key: 'replied', color: 'teal' },
  drafted: { key: 'drafted', color: 'teal' },
  held_back: { key: 'held_back', color: 'amber' },
  handed_off: { key: 'handed_off', color: 'amber' },
  rule_hand_off: { key: 'rule_hand_off', color: 'amber' },
  monthly_limit: { key: 'monthly_limit', color: 'ruby' },
  plan_limit: { key: 'plan_limit', color: 'ruby' },
  conversation_cap: { key: 'conversation_cap', color: 'ruby' },
  budget_stop: { key: 'budget_stop', color: 'ruby' },
  no_reply: { key: 'no_reply', color: 'slate' },
  // Every try failed; the turn's reply field holds the error.
  failed: { key: 'failed', color: 'ruby' },
};

// How a rule was matched: quick recall, model check, code check or the prompt.
export const METHOD_ICONS = {
  quick: 'i-lucide-zap',
  model: 'i-lucide-brain',
  code: 'i-lucide-code',
  prompt: 'i-lucide-message-square',
};

// How a whole conversation stands: the label key under AI_AGENT.SESSIONS.OUTCOME and the Label color.
export const SESSION_OUTCOMES = {
  solved: { key: 'solved', color: 'teal' },
  handed_off: { key: 'handed_off', color: OUTCOMES.handed_off.color },
  open: { key: 'open', color: 'slate' },
};
