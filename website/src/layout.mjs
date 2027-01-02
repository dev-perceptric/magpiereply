// The page shell: head, header with the Product, Solutions and Resources menus, footer. Every page goes through page().
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { esc, h, icon, mark, spriteFor } from './kit.mjs';
import { UPDATES } from './updates.mjs';

// Each stylesheet and script URL carries a hash of its contents, so browsers fetch the new file after every change.
const assetsDir = new URL('../assets/', import.meta.url);
const versioned = name => `/assets/${name}?v=${createHash('sha1').update(readFileSync(new URL(name, assetsDir))).digest('hex').slice(0, 10)}`;

// The line drawings import each other, so they go without a hash and the server has browsers check them on each visit (Caddyfile).
const FIGURES = '/assets/figures/index.js';

const SIGNUP = 'https://app.magpiereply.com/app/auth/signup';
const LOGIN = 'https://app.magpiereply.com/app/login';
export const LINKS = { SIGNUP, LOGIN, DEMO: '/ai-agent/#demo', CONTACT: 'mailto:hello@magpiereply.com' };

// The menus in the header. Each item: name, address, icon, and a short line where there's room for one.
const FEATURES = [
  ['Product overview', '/product/', 'layers', 'Everything on one page'],
  ['AI agent', '/ai-agent/', 'sparkle', 'Magpie answers, checks and hands off'],
  ['Voice agent', '/voice/', 'call', 'Answers your phone'],
  ['Procedures', '/features/procedures/', 'list', 'Your steps, followed in order'],
  ['Fact check', '/features/fact-check/', 'shield', 'Each claim matched to a source'],
  ['Shared inbox', '/inbox/', 'inbox', 'Your team and Magpie, side by side'],
  ['Help center', '/help-center/', 'book', 'Answers Magpie reads too'],
  ['Automations', '/features/automations/', 'route', 'Routing and repeat work, no code'],
  ['MCP', '/features/mcp/', 'code', 'Train Magpie from your own AI app'],
];
const CHANNELS = [
  ['Website chat', '/channels/website-chat/', 'chat', 'A chat box in your colors'],
  ['Email', '/channels/email/', 'mail', 'Your support address, shared'],
  ['WhatsApp and social', '/channels/messaging/', 'phone', 'Direct messages, answered'],
  ['All channels', '/channels/', 'globe', 'The full list, plus the API'],
];
const INDUSTRIES = [
  ['Online stores', '/online-stores/', 'store'],
  ['B2B software', '/b2b-software/', 'code'],
  ['Fintech', '/industries/fintech/', 'bank'],
  ['Travel and hospitality', '/industries/travel/', 'plane'],
  ['Education', '/industries/education/', 'cap'],
  ['Marketplaces', '/industries/marketplaces/', 'cart'],
  ['Health and wellness', '/industries/wellness/', 'heart'],
  ['Home services', '/industries/home-services/', 'wrench'],
  ['Internet and phone', '/industries/telecom/', 'wifi'],
  ['All industries', '/industries/', 'building'],
];
const USE_CASES = [
  ['Sales', '/use-cases/sales/', 'tag', 'Answer buyers, pass on leads'],
  ['Support', '/use-cases/support/', 'hand', 'Clear the everyday questions'],
  ['Customer success', '/use-cases/customer-success/', 'star', 'Help new customers get going'],
];
const LEARN = [
  ['Getting started', '/getting-started/', 'play', 'Your first replies, step by step'],
  ['Developers', '/developers/', 'code', 'API, webhooks and chat code'],
  ["What's new", '/changelog/', 'sparkle', 'The latest updates'],
];
const COMPANY = [
  ['About', '/about/', 'building', 'What we make, and why'],
  ['Contact', '/contact/', 'mail', 'Chat, email or a demo'],
  ['Blog', '/blog/', 'pen', 'Guides and honest comparisons'],
];
const COMPARE = [
  ['vs Intercom', '/compare/intercom/', 'swap', 'Pricing and features, compared'],
  ['vs Zendesk', '/compare/zendesk/', 'swap', 'Where each one fits best'],
  ['All comparisons', '/compare/', 'list', 'Six tools, side by side'],
];

const FOOTER = [
  ['Product', [['Product overview', '/product/'], ['Magpie AI agent', '/ai-agent/'], ['Voice agent', '/voice/'], ['Shared inbox', '/inbox/'], ['Help center', '/help-center/'], ['Channels', '/channels/'], ['Integrations', '/integrations/'], ['Pricing', '/pricing/']]],
  ['Features', [['Procedures', '/features/procedures/'], ['MCP', '/features/mcp/'], ['Fact check', '/features/fact-check/'], ['Draft and Auto', '/features/draft-and-auto/'], ['Knowledge', '/features/knowledge/'], ['Tests and Traces', '/features/tests-and-traces/'], ['Automations', '/features/automations/'], ['Contacts', '/features/contacts/'], ['Reports', '/features/reports/'], ['Surveys', '/features/surveys/'], ['Campaigns', '/features/campaigns/']]],
  ['Solutions', [...USE_CASES, ...INDUSTRIES].map(([name, href]) => [name, href])],
  ['Resources', [...LEARN.slice(0, 2), ['API reference', '/developers/api/'], ...LEARN.slice(2), ['Blog', '/blog/']].map(([name, href]) => [name, href])],
  ['Compare', [['vs Intercom', '/compare/intercom/'], ['vs Zendesk', '/compare/zendesk/'], ['vs Freshdesk', '/compare/freshdesk/'], ['vs Gorgias', '/compare/gorgias/'], ['vs Tidio', '/compare/tidio/'], ['vs Help Scout', '/compare/help-scout/'], ['All comparisons', '/compare/']]],
  ['Company', [['About', '/about/'], ['Contact', '/contact/'], ['Security', '/security/'], ['Privacy', '/privacy/'], ['Terms', '/terms/']]],
];
const footerLinks = FOOTER.map(([title, links]) => `<div><b>${title}</b>${links.map(([name, href]) => `<a href="${href}">${name}</a>`).join('')}</div>`).join('');

const lineTile = name => `<span class="tile">${icon(name).replace('<svg ', '<svg class="i" ')}</span>`;

// The menus link to the main pages; the footer links to the rest.
function header(path) {
  const link = (href, label) => `<a href="${href}"${path === href ? ' aria-current="page"' : ''}>${label}</a>`;
  const item = ([name, href, iconName, text]) => link(href, `${lineTile(iconName)}<span class="name">${name}${text ? `<small>${text}</small>` : ''}</span>`);
  const group = (title, items, cls = '') => `<div class="group${cls}"><p>${title}</p><div>${items.map(item).join('')}</div></div>`;
  const strip = (href, title, text) => link(href, `<b>${title}</b><small>${text}</small>`);
  const menu = (label, groups, strips = '', cls = '') => `<details name="menu"><summary>${label}</summary><div class="pop"><div class="groups${cls}">${groups}</div>${strips ? `<div class="strips">${strips}</div>` : ''}</div></details>`;
  const tryIt = link(LINKS.DEMO, '<b>Live demo</b><small>Type as a customer, see the reply.</small>').replace('<a ', '<a class="try" ');
  const product = menu(
    'Product',
    group('Features', FEATURES, ' two') + group('Channels', CHANNELS),
    strip('/integrations/', 'Integrations', 'Stripe and Linear today, more on the way') + strip('/security/', 'Security', "How each team's data stays apart"),
  );
  const solutions = menu(
    'Solutions',
    group('Industries', INDUSTRIES, ' two') + `<div class="side">${group('Use cases', USE_CASES)}${tryIt}</div>`,
  );
  const resources = menu(
    'Resources',
    group('Learn', LEARN) + group('Company', COMPANY) + group('Compare', COMPARE),
    link('/changelog/#latest', `<b>${UPDATES[0].title}<i>New</i></b><small>${UPDATES[0].short}</small>`),
    ' three',
  );
  return `<div id="bar"><div><span>Conversations your team handles alone are always free.</span><button aria-label="Close this message">×</button></div></div>
<header><div class="top"><a class="logo" href="/" aria-label="MagpieReply home">${mark()}MagpieReply</a><button id="mb" aria-expanded="false" aria-controls="nav">Menu</button>
<nav id="nav">${product}${solutions}${resources}${link(LINKS.DEMO, 'Live demo')}${link('/pricing/', 'Pricing')}<a class="sign" href="${LOGIN}">Sign in</a></nav>
<a class="btn" href="${SIGNUP}">Get started</a></div><div id="prog"></div></header>`;
}

const footer = `<footer><div><div class="fg" id="foot"><div><a class="logo" href="/" aria-label="MagpieReply home">${mark()}MagpieReply</a><p style="max-width:24em">AI agents for customer-facing teams, with every reply checked before it goes out.</p></div>${footerLinks}</div><p class="legal">© 2026 MagpieReply · hello@magpiereply.com<button type="button" data-motion="text">Pause motion</button></p></div></footer>`;

// The live chat bubble on every page. It talks to the "MagpieReply website" inbox in the Perceptric account.
const CHAT_TOKEN = 'MhwBncJgzCmHVbDDqHPzWSMr';
function chatWidget() {
  return `<script>window.chatwootSettings={position:'right',type:'standard'};(function(d,t){var B='https://app.magpiereply.com',g=d.createElement(t),s=d.getElementsByTagName(t)[0];g.src=B+'/packs/js/sdk.js';g.defer=true;g.async=true;s.parentNode.insertBefore(g,s);g.onload=function(){window.chatwootSDK.run({websiteToken:'${CHAT_TOKEN}',baseUrl:B})}})(document,'script');</script>\n`;
}

// The two font files every page needs right away. base.css has the rest.
const FONTS = ['hanken-grotesk-latin', 'commissioner-latin'];

// Marks the page as animated before it's drawn, so nothing flashes. People who ask for less motion get the still page.
const MOTION_FLAG = "<script>if (!matchMedia('(prefers-reduced-motion: reduce)').matches) document.documentElement.classList.add('js');</script>\n";

// styles and scripts load after base.css and base.js, which every page shares. The homepage brings its own.
// isArticle, image and head (extra tags) are for blog posts, whose titles are long enough to stand without our name.
export function page({ path, title, description, body, styles = ['site.css'], scripts = ['site.js'], noindex = false, isArticle = false, image = '/assets/og.png', head = '' }) {
  const content = `${header(path)}\n<main>\n${body}\n</main>\n${footer}\n`;
  const fullTitle = path === '/' || isArticle ? title : `${title} | MagpieReply`;
  return h(
    '<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n',
    `<title>${esc(fullTitle)}</title>\n<meta name="description" content="${esc(description)}">\n`,
    noindex ? '<meta name="robots" content="noindex">\n' : `<link rel="canonical" href="https://magpiereply.com${path}">\n`,
    `<meta property="og:title" content="${esc(fullTitle)}">\n<meta property="og:description" content="${esc(description)}">\n<meta property="og:image" content="https://magpiereply.com${image}">\n<meta property="og:type" content="${isArticle ? 'article' : 'website'}">\n<meta name="twitter:card" content="summary_large_image">\n`,
    '<link rel="icon" href="/assets/logo_thumbnail.svg" type="image/svg+xml">\n',
    FONTS.map(name => `<link rel="preload" href="/assets/fonts/${name}.woff2" as="font" type="font/woff2" crossorigin>\n`),
    ['base.css', ...styles].map(name => `<link rel="stylesheet" href="${versioned(name)}">\n`),
    head,
    MOTION_FLAG,
    '</head>\n<body>\n',
    spriteFor(content),
    content,
    `<script src="${versioned('base.js')}" data-figures="${FIGURES}" defer></script>\n`,
    scripts.map(name => `<script src="${versioned(name)}" defer></script>\n`),
    chatWidget(),
    '</body>\n</html>\n',
  );
}
