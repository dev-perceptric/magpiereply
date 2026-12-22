// The page shell: head, header with the Product menu, footer. Every page goes through page().
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { esc, h, mark, spriteFor, tile } from './kit.mjs';

// Each stylesheet and script URL carries a hash of its contents, so browsers fetch the new file after every change.
const assetsDir = new URL('../assets/', import.meta.url);
const versioned = name => `/assets/${name}?v=${createHash('sha1').update(readFileSync(new URL(name, assetsDir))).digest('hex').slice(0, 10)}`;

// The line drawings import each other, so they go without a hash and the server has browsers check them on each visit (Caddyfile).
const FIGURES = '/assets/figures/index.js';

const SIGNUP = 'https://app.magpiereply.com/app/auth/signup';
const LOGIN = 'https://app.magpiereply.com/app/login';
export const LINKS = { SIGNUP, LOGIN, DEMO: '/ai-agent/#demo', CONTACT: 'mailto:hello@magpiereply.com' };

const MENU = [
  ['Magpie', '/ai-agent/', 'bolt', 'AI agent that answers, checks its facts and hands off'],
  ['Shared inbox', '/inbox/', 'inbox', 'Every channel in one inbox for your whole team'],
  ['Help center', '/help-center/', 'book', 'Articles your customers and Magpie both read'],
  ['Contacts', '/features/contacts/', 'users', 'People, companies, notes and full history'],
  ['Automations', '/features/automations/', 'replay', 'Routing and repeat work without code'],
  ['Reports', '/features/reports/', 'chart', "See what's working and what Magpie handled"],
];
const menuLinks = MENU.map(([name, href, iconName, text]) => `<a href="${href}">${tile(iconName)}<div>${name}<span>${text}</span></div></a>`).join('');

const FOOTER = [
  ['Product', [['Magpie AI agent', '/ai-agent/'], ['Shared inbox', '/inbox/'], ['Help center', '/help-center/'], ['Channels', '/channels/'], ['Integrations', '/integrations/'], ['Pricing', '/pricing/']]],
  ['Features', [['Fact check', '/features/fact-check/'], ['Draft and Auto', '/features/draft-and-auto/'], ['Knowledge', '/features/knowledge/'], ['Tests and Traces', '/features/tests-and-traces/'], ['Automations', '/features/automations/'], ['Reports', '/features/reports/'], ['Surveys', '/features/surveys/'], ['Campaigns', '/features/campaigns/']]],
  ['Use cases', [['Online stores', '/online-stores/'], ['B2B software', '/b2b-software/'], ['All industries', '/industries/'], ['vs Intercom', '/compare/intercom/'], ['vs Zendesk', '/compare/zendesk/']]],
  ['Company', [['Security', '/security/'], ['Privacy', '/privacy/'], ['Terms', '/terms/']]],
];
const footerLinks = FOOTER.map(([title, links]) => `<div><b>${title}</b>${links.map(([name, href]) => `<a href="${href}">${name}</a>`).join('')}</div>`).join('');

// The Product menu links to the main pages; the footer links to the rest.
function header(path) {
  const link = (href, label) => `<a href="${href}"${path === href ? ' aria-current="page"' : ''}>${label}</a>`;
  return `<div id="bar"><div><span>Conversations your team handles alone are always free.</span><button aria-label="Close this message">×</button></div></div>
<header><div class="top"><a class="logo" href="/" aria-label="MagpieReply home">${mark()}MagpieReply</a><button id="mb" aria-expanded="false" aria-controls="nav">Menu</button>
<nav id="nav"><details><summary>Product</summary><div class="pop" id="pop">${menuLinks}</div></details>${link('/industries/', 'Use cases')}${link('/integrations/', 'Integrations')}${link('/security/', 'Security')}${link('/pricing/', 'Pricing')}<a class="sign" href="${LOGIN}">Sign in</a></nav>
<a class="btn" href="${SIGNUP}">Get started</a></div><div id="prog"></div></header>`;
}

const footer = `<footer><div><div class="fg" id="foot"><div><a class="logo" href="/" aria-label="MagpieReply home">${mark('#ffffff')}MagpieReply</a><p style="max-width:24em">The support inbox with an AI agent that checks its facts before it answers.</p></div>${footerLinks}</div><p class="legal">© 2026 MagpieReply · hello@magpiereply.com<button type="button" data-motion="text">Pause motion</button></p></div></footer>`;

// The live chat bubble on every page. It talks to the "MagpieReply website" inbox in the Perceptric account.
const CHAT_TOKEN = 'MhwBncJgzCmHVbDDqHPzWSMr';
function chatWidget() {
  return `<script>window.chatwootSettings={position:'right',type:'standard'};(function(d,t){var B='https://app.magpiereply.com',g=d.createElement(t),s=d.getElementsByTagName(t)[0];g.src=B+'/packs/js/sdk.js';g.defer=true;g.async=true;s.parentNode.insertBefore(g,s);g.onload=function(){window.chatwootSDK.run({websiteToken:'${CHAT_TOKEN}',baseUrl:B})}})(document,'script');</script>\n`;
}

const FONTS = 'family=Familjen+Grotesk:wght@500;600&family=Geist+Mono:wght@400;500&family=Inter:wght@400;500;600';

// Marks the page as animated before it's drawn, so nothing flashes. People who ask for less motion get the still page.
const MOTION_FLAG = "<script>if (!matchMedia('(prefers-reduced-motion: reduce)').matches) document.documentElement.classList.add('js');</script>\n";

// styles and scripts load after base.css and base.js, which every page shares. The homepage brings its own.
export function page({ path, title, description, body, styles = ['site.css'], scripts = ['site.js'], noindex = false }) {
  const content = `${header(path)}\n<main>\n${body}\n</main>\n${footer}\n`;
  const fullTitle = path === '/' ? title : `${title} | MagpieReply`;
  return h(
    '<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n',
    `<title>${esc(fullTitle)}</title>\n<meta name="description" content="${esc(description)}">\n`,
    noindex ? '<meta name="robots" content="noindex">\n' : `<link rel="canonical" href="https://magpiereply.com${path}">\n`,
    `<meta property="og:title" content="${esc(fullTitle)}">\n<meta property="og:description" content="${esc(description)}">\n<meta property="og:image" content="https://magpiereply.com/assets/og.png">\n<meta property="og:type" content="website">\n<meta name="twitter:card" content="summary_large_image">\n`,
    '<link rel="icon" href="/assets/logo_thumbnail.svg" type="image/svg+xml">\n',
    '<link rel="preconnect" href="https://fonts.googleapis.com">\n<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n',
    `<link href="https://fonts.googleapis.com/css2?${FONTS}&display=swap" rel="stylesheet">\n`,
    ['base.css', ...styles].map(name => `<link rel="stylesheet" href="${versioned(name)}">\n`),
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
