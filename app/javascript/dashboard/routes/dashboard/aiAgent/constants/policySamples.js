// Starter policies offered as chips in a new policy's editor, by category. Each key
// names its title and text under AI_AGENT.GUIDANCE.SAMPLES.<CATEGORY>.<KEY>.
export const POLICY_SAMPLES = {
  communication_style: [
    'PLAIN_WORDS',
    'SHORT_ANSWERS',
    'NO_PROMISES',
    'MATCH_LANGUAGE',
    'APOLOGIZE_ONCE',
  ],
  clarification: ['SHORT_MESSAGES', 'WHICH_PRODUCT', 'WHERE', 'ONE_QUESTION'],
  content_sources: ['CONTENT_ONLY', 'NEWEST_PAGE', 'LINK_ARTICLE'],
  spam: ['SALES_PITCHES', 'CRYPTO', 'LINK_ONLY'],
  other: ['OFFER_PERSON', 'NO_PASSWORDS', 'AFTER_HOURS'],
};

// How many chips show before "more" opens the rest.
export const SAMPLES_SHOWN = 3;
