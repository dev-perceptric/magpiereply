// Setup steps in the order Get started and the sidebar card show them.
export const SETUP_STEP_KEYS = [
  'channel_on',
  'content',
  'tone',
  'preview',
  'widget',
];

export const SETUP_STEP_ICONS = {
  channel_on: 'i-lucide-power',
  content: 'i-lucide-book-open',
  tone: 'i-lucide-palette',
  preview: 'i-lucide-eye',
  widget: 'i-lucide-code-xml',
};

// The server reports the first four under `steps` and the widget next to them.
// Without a reply (no team yet, or the call failed) nothing is done.
export const setupStepsFrom = reply => {
  const steps = reply?.steps || {};
  return SETUP_STEP_KEYS.map(key => ({
    key,
    done: Boolean(key === 'widget' ? reply?.widget : steps[key]),
  }));
};
