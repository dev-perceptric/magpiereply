// Copies the outside libraries the site uses into assets/vendor/ and writes src/icons.json from Lucide.
// Run it after `npm install` whenever a library version changes, then rebuild the pages:
//   npm install && npm run vendor && node src/build.mjs
// The copied files are committed, so building and serving the site never needs node_modules.

import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const modules = join(root, 'node_modules');
const vendor = join(root, 'assets', 'vendor');

const FILES = [
  ['gsap/dist/gsap.min.js', 'gsap.min.js'],
  ['gsap/dist/ScrollTrigger.min.js', 'ScrollTrigger.min.js'],
  ['lenis/dist/lenis.min.js', 'lenis.min.js'],
  ['lenis/dist/lenis.css', 'lenis.css'],
  ['motion/dist/motion.js', 'motion.min.js'],
  ['open-props/open-props.min.css', 'open-props.min.css'],
];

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
};

mkdirSync(vendor, { recursive: true });
for (const [from, to] of FILES) copyFileSync(join(modules, from), join(vendor, to));

// Keep only the drawing inside each <svg>, so kit.mjs wraps it in the site's own stroke settings.
const icons = {};
for (const [name, lucide] of Object.entries(ICONS)) {
  const svg = readFileSync(join(modules, 'lucide-static', 'icons', `${lucide}.svg`), 'utf8');
  icons[name] = svg.replace(/<!--[\s\S]*?-->/g, '').replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>[\s\S]*$/, '').replace(/\s*\n\s*/g, '').trim();
}
writeFileSync(join(root, 'src', 'icons.json'), `${JSON.stringify(icons, null, 2)}\n`);
console.log(`vendored ${FILES.length} files and ${Object.keys(icons).length} icons`);
