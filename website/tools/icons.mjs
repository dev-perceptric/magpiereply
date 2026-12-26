// Writes src/icons.json, the drawings icon() uses, from Lucide. To add an icon, list it here and run:
//   npm install && npm run icons && node src/build.mjs
// The result is committed, so building and serving the site never needs node_modules.

import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const modules = join(root, 'node_modules');

// Our icon name → the Lucide icon drawn for it.
const ICONS = {
  inbox: 'inbox',
  chat: 'message-square',
  mail: 'mail',
  phone: 'smartphone',
  sms: 'message-square-more',
  book: 'book-open',
  globe: 'globe',
  file: 'file-text',
  bolt: 'zap',
  users: 'users',
  user: 'user',
  chart: 'chart-column',
  shield: 'shield-check',
  lock: 'lock',
  eye: 'eye',
  eyeoff: 'eye-off',
  check: 'check',
  x: 'x',
  sparkle: 'sparkles',
  flask: 'flask-conical',
  list: 'list',
  plug: 'plug',
  megaphone: 'megaphone',
  star: 'star',
  gear: 'settings',
  search: 'search',
  code: 'code',
  server: 'server',
  card: 'credit-card',
  bug: 'bug',
  cart: 'shopping-cart',
  building: 'building-2',
  pause: 'pause',
  play: 'play',
  plane: 'plane',
  cap: 'graduation-cap',
  heart: 'heart',
  store: 'store',
  bank: 'landmark',
  arrow: 'arrow-right',
  hand: 'hand',
  pause: 'pause',
  dollar: 'dollar-sign',
  clock: 'clock',
  tag: 'tag',
  route: 'route',
  git: 'git-branch',
  home: 'house',
  layers: 'layers',
  sun: 'sun',
  wrench: 'wrench',
  wifi: 'wifi',
  swap: 'arrow-left-right',
  bed: 'bed-double',
  bag: 'shopping-bag',
  truck: 'truck',
  call: 'phone-call',
  wave: 'audio-lines',
  mic: 'mic',
  sliders: 'sliders-horizontal',
  pen: 'pencil',
  undo: 'undo-2',
};

// Keep only the drawing inside each <svg>, so kit.mjs wraps it in the site's own stroke settings.
const icons = {};
for (const [name, lucide] of Object.entries(ICONS)) {
  const svg = readFileSync(join(modules, 'lucide-static', 'icons', `${lucide}.svg`), 'utf8');
  icons[name] = svg.replace(/<!--[\s\S]*?-->/g, '').replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>[\s\S]*$/, '').replace(/\s*\n\s*/g, '').trim();
}
writeFileSync(join(root, 'src', 'icons.json'), `${JSON.stringify(icons, null, 2)}\n`);
console.log(`${Object.keys(icons).length} icons written`);
