// The dots between stats are laid out with flex gap, so the DOM text has no spaces around them.
export const statText = wrapper =>
  wrapper
    .text()
    .replace(/\s*·\s*/g, ' · ')
    .replace(/^Last \d+ days /, '')
    .replace(/\s+/g, ' ');
