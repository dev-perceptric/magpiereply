// The key and the order of the values are fixed here; the words come from
// AI_AGENT.ATTRIBUTES.TEMPLATES.<id>. Each value id is a key under its VALUES.
export const ATTRIBUTE_TEMPLATES = [
  {
    id: 'SENTIMENT',
    key: 'sentiment',
    purpose: 'escalation',
    values: ['POSITIVE', 'NEUTRAL', 'FRUSTRATED', 'ANGRY'],
  },
  {
    id: 'ISSUE_TYPE',
    key: 'issue_type',
    purpose: 'routing',
    values: [
      'QUESTION',
      'BUG',
      'BILLING',
      'ACCOUNT_ACCESS',
      'FEATURE_REQUEST',
      'OTHER',
    ],
  },
  {
    id: 'URGENCY',
    key: 'urgency',
    purpose: 'escalation',
    values: ['LOW', 'NORMAL', 'HIGH', 'URGENT'],
  },
  {
    id: 'SPAM',
    key: 'spam',
    purpose: 'filtering',
    values: ['SPAM', 'NOT_SPAM'],
  },
  {
    id: 'PRODUCT_AREA',
    key: 'product_area',
    purpose: 'routing',
    values: ['BILLING', 'ACCOUNT', 'OTHER'],
  },
  {
    id: 'COMPLEXITY',
    key: 'complexity',
    purpose: 'escalation',
    values: ['SIMPLE', 'MODERATE', 'COMPLEX'],
  },
];

export const ATTRIBUTE_PURPOSES = [
  'escalation',
  'routing',
  'filtering',
  'reporting',
];
