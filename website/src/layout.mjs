// The page shell: head, nav with the Product menu, footer. Every page goes through page().
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { esc, h, icon, logo, mark } from './kit.mjs';

// Each stylesheet and script URL carries a hash of its contents, so browsers fetch the new file after every change.
const assetsDir = new URL('../assets/', import.meta.url);
const versioned = name => `/assets/${name}?v=${createHash('sha1').update(readFileSync(new URL(name, assetsDir))).digest('hex').slice(0, 10)}`;

const SIGNUP = 'https://app.magpiereply.com/app/auth/signup';
const LOGIN = 'https://app.magpiereply.com/app/login';
export const LINKS = { SIGNUP, LOGIN, DEMO: '/#demo', CONTACT: 'mailto:hello@magpiereply.com' };

const PRODUCTS = [
  ['/ai-agent/', 'sparkle', 'Magpie', 'AI agent that answers, checks its facts and hands off', 'New'],
  ['/inbox/', 'inbox', 'Shared inbox', 'Every channel in one inbox for your whole team'],
  ['/help-center/', 'book', 'Help center', 'Articles your customers and Magpie both read'],
  ['/features/contacts/', 'users', 'Contacts', 'People, companies, notes and full history'],
];
const FEATURES = [
  ['/features/fact-check/', 'Fact check'],
  ['/features/draft-and-auto/', 'Draft and Auto'],
  ['/features/knowledge/', 'Knowledge'],
  ['/features/tests-and-traces/', 'Tests and Traces'],
  ['/channels/', 'Channels'],
  ['/features/automations/', 'Automations'],
  ['/features/campaigns/', 'Campaigns'],
  ['/features/reports/', 'Reports'],
  ['/features/surveys/', 'Surveys'],
  ['/integrations/', 'Integrations'],
];
const USE_CASES = [
  ['/online-stores/', 'Online stores'],
  ['/b2b-software/', 'B2B software'],
  ['/industries/fintech/', 'Fintech'],
  ['/industries/travel/', 'Travel and hospitality'],
  ['/industries/education/', 'Education'],
  ['/industries/marketplaces/', 'Marketplaces'],
  ['/industries/wellness/', 'Health and wellness'],
  ['/industries/', 'All use cases'],
];

function mega() {
  const products = PRODUCTS.map(([href, ic, name, desc, tag]) => `<a class="mega-link" href="${href}"><span class="ic">${icon(ic)}</span><span><b>${name}${tag ? `<span class="tag">${tag}</span>` : ''}</b><span>${desc}</span></span></a>`).join('');
  const simple = list => list.map(([href, name]) => `<a href="${href}">${name}</a>`).join('');
  return `<div class="mega" id="mega"><div class="wrap mega-grid">
  <div><h5>Products</h5>${products}</div>
  <div class="mega-simple"><h5>Features</h5>${simple(FEATURES)}</div>
  <div class="mega-simple"><h5>Use cases</h5>${simple(USE_CASES)}</div>
  <div><a class="mega-card" href="/#demo"><img src="/assets/photos/support-team.webp" alt="A smiling customer support team wearing headsets" loading="lazy" width="1600" height="1067"><div><b>Try Magpie yourself</b><span>Chat as a customer and watch it look things up, write and check a reply.</span></div></a></div>
  <div class="mega-simple mega-mobile"><h5>Company</h5><a href="/pricing/">Pricing</a><a href="/security/">Security</a><a href="${LOGIN}">Sign in</a></div>
</div></div>`;
}

function nav(path) {
  const link = (href, label) => `<a href="${href}"${path === href ? ' aria-current="page"' : ''}>${label}</a>`;
  return `<header class="nav" id="nav"><div class="wrap nav-row">
  <a class="logo" href="/" aria-label="MagpieReply home">${mark()}MagpieReply</a>
  <nav class="nav-links" aria-label="Main"><button type="button" id="prodBtn" aria-expanded="false" aria-controls="mega">Product<svg viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.6"><path d="M2.5 4.5 6 8l3.5-3.5"/></svg></button>${link('/industries/', 'Use cases')}${link('/integrations/', 'Integrations')}${link('/security/', 'Security')}${link('/pricing/', 'Pricing')}</nav>
  <div class="nav-act"><a class="signin" href="${LOGIN}">Sign in</a><a class="btn btn-dark btn-sm" href="${SIGNUP}">Get started</a></div>
  <button class="menu-btn" id="menuBtn" type="button" aria-label="Open menu" aria-expanded="false" aria-controls="mega">${icon('list')}</button>
</div>${mega()}</header>`;
}

// The footer's big wordmark: letters rise in, a blue shine sweeps across, and real bits of the product float
// around it (channel logos, customer faces, Magpie's statuses). Decorative only, so hidden from screen readers.
function footerStage() {
  const letters = [...'MagpieReply'].map((letter, index) => `<span style="--i:${index}">${letter}</span>`).join('');
  const face = (id, name) => `<i class="ft-face" style="background-image:url(/assets/faces/${id}.webp)" title="${name}"></i>`;
  const chip = (html, cls, style) => `<div class="ft-chip ${cls}" style="${style}">${html}</div>`;
  const check = '<span class="ft-ok">✓</span>';
  const floats = [
    chip(`${logo('whatsapp')}WhatsApp`, 'a', 'left:2%;top:6%'),
    chip(`${face('1065084', 'Maya')}<span>Charged twice?</span>`, 'b', 'left:18%;top:-4%'),
    chip(`${check}Fact check passed`, 'c', 'left:41%;top:2%'),
    chip(`${logo('instagram')}Instagram`, 'd', 'right:22%;top:-6%'),
    chip(`${face('2379004', 'Sam')}<span>Solved by Magpie</span>`, 'e', 'right:2%;top:8%'),
    chip(`${logo('gmail')}Email`, 'f', 'left:8%;bottom:4%'),
    chip(`${logo('stripe')}Stripe lookup`, 'g', 'left:34%;bottom:-2%'),
    chip(`${face('774909', 'Priya')}<span>Handed to Keren</span>`, 'h', 'right:26%;bottom:2%'),
    chip(`${logo('telegram')}Telegram`, 'i', 'right:4%;bottom:6%'),
  ].join('');
  return `<div class="ft-stage rv" aria-hidden="true"><div class="ft-glow"></div><div class="ft-floats">${floats}</div><div class="ft-word"><span class="ft-letters">${letters}</span><span class="ft-shine">MagpieReply</span></div></div>`;
}

function footer() {
  const col = (title, links) => `<div class="ft-col"><h5>${title}</h5>${links.map(([href, label]) => `<a href="${href}">${label}</a>`).join('')}</div>`;
  return `<footer class="footer"><div class="wrap">
  <div class="ft-top">
    <div class="ft-brand"><a class="logo" href="/">${mark('#fff')}MagpieReply</a><p>The support inbox with an AI agent that checks its facts before it answers.</p><div class="ctas"><a class="btn btn-light btn-sm" href="${SIGNUP}">Get started</a></div></div>
    ${col('Product', [['/ai-agent/', 'Magpie AI agent'], ['/inbox/', 'Shared inbox'], ['/help-center/', 'Help center'], ['/channels/', 'Channels'], ['/integrations/', 'Integrations'], ['/pricing/', 'Pricing']])}
    ${col('Features', [['/features/fact-check/', 'Fact check'], ['/features/draft-and-auto/', 'Draft and Auto'], ['/features/knowledge/', 'Knowledge'], ['/features/tests-and-traces/', 'Tests and Traces'], ['/features/automations/', 'Automations'], ['/features/reports/', 'Reports']])}
    ${col('Use cases', [['/online-stores/', 'Online stores'], ['/b2b-software/', 'B2B software'], ['/industries/', 'All industries'], ['/compare/intercom/', 'vs Intercom'], ['/compare/zendesk/', 'vs Zendesk']])}
    ${col('Company', [['/security/', 'Security'], ['mailto:hello@magpiereply.com', 'Contact'], ['/privacy/', 'Privacy'], ['/terms/', 'Terms']])}
  </div>
  ${footerStage()}
  <div class="ft-bottom"><span>© 2026 MagpieReply</span><span><a href="mailto:hello@magpiereply.com">hello@magpiereply.com</a></span></div>
</div></footer>`;
}

// The live chat bubble on every page. It talks to the "MagpieReply website" inbox in the Perceptric account.
const CHAT_TOKEN = 'MhwBncJgzCmHVbDDqHPzWSMr';
function chatWidget() {
  return `<script>window.chatwootSettings={position:'right',type:'standard'};(function(d,t){var B='https://app.magpiereply.com',g=d.createElement(t),s=d.getElementsByTagName(t)[0];g.src=B+'/packs/js/sdk.js';g.defer=true;g.async=true;s.parentNode.insertBefore(g,s);g.onload=function(){window.chatwootSDK.run({websiteToken:'${CHAT_TOKEN}',baseUrl:B})}})(document,'script');</script>\n`;
}

export function page({ path, title, description, body, announce = true, scripts = [], noindex = false }) {
  const fullTitle = path === '/' ? title : `${title} | MagpieReply`;
  return h(
    '<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1">\n',
    `<title>${esc(fullTitle)}</title>\n<meta name="description" content="${esc(description)}">\n`,
    noindex ? '<meta name="robots" content="noindex">\n' : `<link rel="canonical" href="https://magpiereply.com${path}">\n`,
    `<meta property="og:title" content="${esc(fullTitle)}">\n<meta property="og:description" content="${esc(description)}">\n<meta property="og:image" content="https://magpiereply.com/assets/og.png">\n<meta property="og:type" content="website">\n<meta name="twitter:card" content="summary_large_image">\n`,
    '<link rel="icon" href="/assets/logo_thumbnail.svg" type="image/svg+xml">\n',
    '<link rel="preconnect" href="https://fonts.googleapis.com">\n<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n',
    '<link href="https://fonts.googleapis.com/css2?family=Geist:wght@400;500;600&family=Geist+Mono:wght@400;500&display=swap" rel="stylesheet">\n',
    `<link rel="stylesheet" href="${versioned('site.css')}">\n</head>\n<body>\n`,
    announce && `<div class="announce">Magpie, our AI agent, is in early access. Watch it answer a customer.<a href="/#demo">Try the demo</a></div>\n`,
    nav(path),
    `\n<main>\n${body}\n</main>\n`,
    footer(),
    `\n<script src="${versioned('site.js')}" defer></script>\n`,
    scripts.map(src => `<script src="${src.startsWith('/assets/') ? versioned(src.slice(8)) : src}" defer></script>\n`),
    chatWidget(),
    '</body>\n</html>\n',
  );
}
