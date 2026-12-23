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

// The server reports the first four under `steps`. The widget counts once a visitor has loaded or used the chat.
// Without a reply (no team yet, or the call failed) nothing is done.
export const setupStepsFrom = reply => {
  const steps = reply?.steps || {};
  const hasWidget = Boolean(reply?.widget || reply?.widget_seen?.length);
  return SETUP_STEP_KEYS.map(key => ({
    key,
    done: key === 'widget' ? hasWidget : Boolean(steps[key]),
  }));
};
