export const EFFORTS = ['low', 'medium', 'high'];

// Dollars per turn or per run. All of them are "check" amounts on the monthly bill.
export const COSTS = {
  moderation: 0.0002,
  message_review: 0.001,
  tool_review: 0.001,
  effort_medium: 0.0005,
  effort_high: 0.002,
  raise_effort: 0.001,
};

// The model behind each job. Mirrors parlant_host.py. Model names are product
// names, so they stay out of the locale files; `job` is a key under the page's copy.
export const AGENT_MODELS = [
  { job: 'REPLIES', model: 'Claude Sonnet 5.5' },
  { job: 'RULES', model: 'Claude Haiku 5.5' },
  { job: 'FACT_CHECK', model: 'Claude Haiku 5.5' },
  { job: 'SEARCH', model: 'Voyage 3.5' },
];
