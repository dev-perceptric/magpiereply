// The setup wizard's questions, in order. The last screen, done, isn't one of them.
export const WIZARD_STEPS = [
  'website',
  'learn',
  'voice',
  'try',
  'install',
  'replies',
];
export const DONE_STEP = 'done';

// What people build websites with. Each has three steps of its own in the copy.
export const SITE_BUILDERS = [
  'shopify',
  'wordpress',
  'webflow',
  'wix',
  'tag_manager',
  'other',
];

// The chat bubble's color on a new website inbox: MagpieReply's green.
export const WIDGET_COLOR = '#0b8168';

// How often the install step looks for the chat on the site.
export const SEEN_POLL_MS = 5000;

export const TONES = ['warm', 'neutral', 'formal'];
export const LENGTHS = ['short', 'standard', 'long'];
