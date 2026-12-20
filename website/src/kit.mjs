// Small helpers shared by the layout, sections and product screens.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const logosDir = fileURLToPath(new URL('../assets/logos/', import.meta.url));

export const esc = value =>
  String(value).replace(/[&<>"]/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[char]);

// Join HTML parts, skipping empty ones.
export const h = (...parts) => parts.flat(Infinity).filter(part => part !== false && part != null && part !== '').join('');

// Brand colors for the logos in assets/logos (Simple Icons, CC0).
export const BRAND = {
  whatsapp: '#25D366',
  instagram: '#E4405F',
  messenger: '#0866FF',
  facebook: '#0866FF',
  telegram: '#26A5E4',
  line: '#00C300',
  gmail: '#EA4335',
  tiktok: '#000000',
  x: '#000000',
  slack: '#4A154B',
  stripe: '#635BFF',
  linear: '#5E6AD2',
  shopify: '#7AB55C',
  hubspot: '#FF7A59',
  intercom: '#1F8DED',
  zendesk: '#03363D',
  docker: '#2496ED',
  github: '#181717',
  postgresql: '#4169E1',
  redis: '#FF4438',
  anthropic: '#191919',
  claude: '#D97757',
  dialogflow: '#FF9800',
  googletranslate: '#4285F4',
  twilio: '#F22F46',
  okta: '#007DC1',
};

const logoCache = new Map();

// A brand logo as inline SVG, in its brand color unless another is given.
export function logo(name, color = BRAND[name]) {
  if (!logoCache.has(name)) {
    logoCache.set(name, readFileSync(`${logosDir}${name}.svg`, 'utf8'));
  }
  const fill = color || 'currentColor';
  return logoCache.get(name).replace('<svg ', `<svg aria-hidden="true" fill="${fill}" `);
}

// Line icons from Lucide (24px grid, drawn with the current color). tools/vendor.mjs writes icons.json.
const ICONS = JSON.parse(readFileSync(new URL('./icons.json', import.meta.url), 'utf8'));

export function icon(name, size) {
  const style = size ? ` width="${size}" height="${size}"` : '';
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"${style}>${ICONS[name]}</svg>`;
}

// The MagpieReply mark: dark ring, green quarter, center dot.
export const mark = (ink = '#222222') =>
  `<svg viewBox="0 0 32 32" fill="none" aria-hidden="true"><path d="M3.5 28.5V16A12.5 12.5 0 1 1 16 28.5Z" stroke="${ink}" stroke-width="5"/><path d="M28.5 16A12.5 12.5 0 0 1 16 28.5" stroke="#0b8168" stroke-width="5"/><circle cx="16" cy="16" r="3.5" fill="${ink}"/></svg>`;
