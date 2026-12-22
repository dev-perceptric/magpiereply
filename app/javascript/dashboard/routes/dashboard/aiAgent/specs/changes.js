// Changes and sets the way the agent sends them, for the review specs.
export const policy = (over = {}) => ({
  id: 'aiPolicy01',
  category: 'other',
  title: 'Refunds',
  when: 'Someone asks for money back',
  text: 'Refunds take 5 days.',
  enabled: true,
  weight: 'medium',
  priority: 0,
  raise_effort: false,
  review_tools: false,
  labels: [],
  links: [],
  observation_ids: [],
  saved_reply_ids: [],
  ...over,
});

export const change = (over = {}) => ({
  id: 1,
  set_id: 7,
  position: 0,
  section: 'guidance',
  op: 'add',
  item_id: 'aiPolicy01',
  value: policy(),
  before: null,
  reason: 'Your refund page says this.',
  sources: [],
  conflicts: [],
  status: 'pending',
  decided_by: null,
  decided_at: null,
  ...over,
});

export const changeSet = (over = {}) => ({
  id: 7,
  origin: 'build',
  section: null,
  request: null,
  turn_id: null,
  status: 'ready',
  stage: null,
  error: null,
  dropped: 0,
  missed_sections: [],
  created_by: 'Priya',
  created_at: '2026-12-21T10:00:00.000Z',
  finished_at: '2026-12-21T10:03:00.000Z',
  cost_usd: '0.70000',
  counts: { pending: 1, kept: 0, dropped: 0 },
  ...over,
});

export const source = (over = {}) => ({
  kind: 'page',
  title: 'Refund policy',
  url: 'https://example.com/refunds',
  conversation_id: null,
  turn_id: null,
  ...over,
});
