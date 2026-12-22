// The homepage. It has its own header, footer, styles (assets/home.css) and motion (assets/home.js), so it can look
// different from the other pages, which share assets/site.css. Everything readers see is in this HTML; the script only moves it.
import { readFileSync } from 'node:fs';
import { mark } from '../kit.mjs';
import { LINKS } from '../layout.mjs';

// The icons, app logos and example business logos below, each drawn with <use>.
const sprite = readFileSync(new URL('../home-sprite.svg', import.meta.url), 'utf8');

// Customer photos in assets/faces/. The people and businesses are examples.
const FACES = {
  maya: 1130626, jordan: 91227, priya: 3763188, leo: 2379004, sam: 1516680, ana: 2381069,
  keren: 1036623, hana: 1065084, noah: 1222271, nina: 415829, kofi: 614810, ines: 1181686,
};

const glyph = name => `<svg class="i" aria-hidden="true"><use href="#i-${name}"/></svg>`;
const brand = name => `<svg class="i" aria-hidden="true"><use href="#l-${name}"/></svg>`;
const tile = name => `<span class="tile">${glyph(name)}</span>`;
const face = (person, channel = '', cls = '') => `<span class="av${cls ? ` ${cls}` : ''}"><img src="/assets/faces/${FACES[person]}.webp" alt="" width="160" height="160">${channel ? `<b>${brand(channel)}</b>` : ''}</span>`;
const named = (picture, text) => `<span class="nm">${picture}<span>${text}</span></span>`;
const MAGPIE_FACE = '<span class="av mp"><svg aria-hidden="true"><use href="#m"/></svg></span>';
const repeat = (count, draw) => Array.from({ length: count }, (_, i) => draw(i)).join('');

const CHANNELS = [
  ['WhatsApp', 'WhatsApp'], ['Instagram', 'Instagram'], ['Messenger', 'Messenger'], ['Email', 'Email'], ['Website chat', 'Chat'],
  ['Telegram', 'Telegram'], ['LINE', 'LINE'], ['TikTok', 'TikTok'], ['X', 'X'], ['SMS', 'SMS'],
];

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
  ['Features', [['Fact check', '/features/fact-check/'], ['Draft and Auto', '/features/draft-and-auto/'], ['Knowledge', '/features/knowledge/'], ['Tests and Traces', '/features/tests-and-traces/'], ['Automations', '/features/automations/'], ['Reports', '/features/reports/']]],
  ['Use cases', [['Online stores', '/online-stores/'], ['B2B software', '/b2b-software/'], ['All industries', '/industries/'], ['vs Intercom', '/compare/intercom/'], ['vs Zendesk', '/compare/zendesk/']]],
  ['Company', [['Security', '/security/'], ['Privacy', '/privacy/'], ['Terms', '/terms/']]],
];
const footerLinks = FOOTER.map(([title, links]) => `<div><b>${title}</b>${links.map(([name, href]) => `<a href="${href}">${name}</a>`).join('')}</div>`).join('');

const header = `<div id="bar"><div><span>Conversations your team handles alone are always free.</span><button aria-label="Close this message">×</button></div></div>
<header><div class="top"><a class="logo" href="/" aria-label="MagpieReply home">${mark()}MagpieReply</a><button id="mb" aria-expanded="false" aria-controls="nav">Menu</button>
<nav id="nav"><details><summary>Product</summary><div class="pop" id="pop">${menuLinks}</div></details><a href="#uses">Use cases</a><a href="/integrations/">Integrations</a><a href="/security/">Security</a><a href="#pricing">Pricing</a><a class="sign" href="${LINKS.LOGIN}">Sign in</a></nav>
<a class="btn" href="${LINKS.SIGNUP}">Get started</a></div><div id="prog"></div></header>`;

const footer = `<footer><div><div class="fg" id="foot"><div><a class="logo" href="/" aria-label="MagpieReply home">${mark('#ffffff')}MagpieReply</a><p style="max-width:24em">The support inbox with an AI agent that checks its facts before it answers.</p></div>${footerLinks}</div><p class="legal">© 2026 MagpieReply · hello@magpiereply.com</p></div></footer>`;

// Channel picker: one chat per channel, and the script shows the one picked.
const CHATS = [
  { customer: 'maya', question: "Can I skip next month's delivery?", answer: 'Yes. Go to Account, Subscriptions and pick Skip next delivery.', note: 'Fact check passed' },
  { customer: 'jordan', question: 'Can I return a bag of beans I opened?', answer: 'Yes. You have 30 days from delivery, even if the bag is open. The returns page has the steps.', note: 'Fact check passed' },
  { customer: 'priya', question: 'This is my third late order. I want a manager.', answer: "I'm sorry about that. I've passed this to our team with the full chat, so you won't need to repeat yourself.", note: 'Handed to a person', waiting: true },
  { customer: 'sam', question: 'Do you ship to Canada?', answer: 'Yes. Canada Standard is $14 and takes 5 to 10 business days.', note: 'Fact check passed' },
  { customer: 'ana', question: 'Why do I see two charges?', answer: 'You were charged once. The second line is a card hold, and your bank drops it in 3 to 5 days.', note: 'Checked in Stripe' },
];
const channelButtons = CHANNELS.map(([name, id], i) => `<button type="button" aria-pressed="${i === 0}">${brand(id)}${name}</button>`).join('');
const channelChats = CHANNELS.map(([name, id], i) => {
  const chat = CHATS[i % CHATS.length];
  return `<div class="chat"${i ? ' hidden' : ''}><div class="hd"><svg aria-hidden="true"><use href="#b-tide"/></svg>Tidewell Coffee on ${name}<span class="ic">${brand(id)}</span></div><div class="ln fade">${face(chat.customer)}<p class="q">${chat.question}</p></div><div class="ln r fade" style="--d:350ms"><p class="a">${chat.answer}</p>${MAGPIE_FACE}</div><span class="tag fade${chat.waiting ? ' w' : ''}" style="--d:650ms">${chat.note}</span></div>`;
}).join('');

// Product tour: a list of products, each with its own screen.
const panelRows = (title, right, items) => `<div class="bar"><span>${title}</span><span>${right}</span></div>${items.map(([label, status, waiting], i) => `<div class="li fade" style="--d:${i * 110}ms"><span>${label}</span><span class="tag${waiting ? ' w' : ''}">${status}</span></div>`).join('')}`;
const TOUR = [
  { name: 'Magpie AI agent', icon: 'bolt', text: 'Magpie looks things up, writes a reply and checks it against your sources before it goes out.', href: '/ai-agent/', linkText: 'Meet Magpie', panel: panelRows(`<span class="nm">${face('maya')}Maya Chen</span>`,brand('WhatsApp'),[[named(glyph('lock'),'Hid private data'),'Done'], [named(glyph('book'),'Searched help center'),'2 sources'], [named(brand('Stripe'),'Looked up Stripe charges'),'2 found'], [named(glyph('shield'),'Fact check'),'Passed']])+`<div class="say"><div class="ln fade" style="--d:200ms">${face('maya')}<p class="q">Hi, I got charged twice for order #4821??</p></div><div class="ln r fade" style="--d:600ms"><p class="a">You were charged once, $86.00 on Nov 12. The second line is a card hold, and your bank drops it in 3 to 5 days.</p>${MAGPIE_FACE}</div></div>` },
  { name: 'Shared inbox', icon: 'inbox', text: 'Work goes to whoever should handle it, and every past chat with a customer sits in one view.', href: '/inbox/', linkText: 'See the shared inbox', panel: panelRows('All open', '4 chats', [[named(face('maya', 'WhatsApp'),'<b>Maya Chen</b><br>I think I was charged twice'),'Magpie drafted'], [named(face('jordan', 'Instagram'),'<b>Jordan Lee</b><br>Can I return a bag of beans?'),'Solved by Magpie'], [named(face('priya', 'Messenger'),'<b>Priya Nair</b><br>I want a manager'),'Handed off', 1], [named(face('leo', 'Email'),'<b>Leo Garcia</b><br>My card was declined'),'Magpie drafted']]) },
  { name: 'Help center', icon: 'book', text: 'Your customers read your articles to help themselves, and Magpie reads them to answer everyone else.', href: '/help-center/', linkText: 'See the help center', panel: panelRows('Articles', '4 shown', [[named(glyph('file'),'Shipping and delivery'),'Published'], [named(glyph('file'),'Returns and refunds'),'Published'], [named(glyph('file'),'Why do I see two charges?'),'Published'], [named(glyph('file'),'Change your subscription'),'Draft', 1]]) },
  { name: 'Automations', icon: 'replay', text: 'Set up routing and other repeat work without code, so chats reach the right person sooner.', href: '/features/automations/', linkText: 'See automations', panel: panelRows('Rules', '3 on', [[named(glyph('card'),'Message mentions a refund'),'Send to billing'], [named(glyph('hand'),'Customer asks for a manager'),'Mark urgent', 1], [named(glyph('tag'),'New wholesale question'),'Send to sales']]) },
];
const tourList = TOUR.map((item, i) => `<div><button type="button" id="t${i}" aria-expanded="${i === 0}" aria-controls="win">${glyph(item.icon)}${item.name}</button><div class="bd"${i ? ' hidden' : ''}><p class="sub">${item.text}</p><a class="link" href="${item.href}">${item.linkText}</a></div></div>`).join('');
const tourPanels = TOUR.map((item, i) => `<div${i ? ' hidden' : ''}>${item.panel}</div>`).join('');

// Use cases: each has an animated picture and a short chat.
const USE_CASES = [
  {
    business: 'Northwind Outfitters', badge: 'north', color: '#d5e8e3', dark: false, customer: 'jordan', channel: 'Instagram',
    href: '/online-stores/', linkText: 'See online stores', title: 'Support that keeps shoppers coming back',
    text: 'Magpie answers shipping, returns and payment questions from your own policies, at any hour, and hands the tricky ones to your team with a note.',
    question: 'Can I return a jacket I wore once? Tags are still on.',
    answer: 'Yes! Items with tags still on can be returned within 30 days, and returns are free.',
    proof: 'From your returns policy',
    picture: `<svg viewBox="0 0 560 236"><g fill="#fff" stroke="#101514" stroke-width="3" stroke-linejoin="round"><path d="M112 40 70 62 36 150l34 14 20-44v90h108v-90l20 44 34-14-34-88-42-22-32 18z"/><path d="M144 58v152M112 40l32 40 32-40" fill="none"/><path d="M104 158h24M160 158h24" fill="none"/></g><g class="tagswing"><path d="M198 112v26" stroke="#101514" stroke-width="2"/><path d="M184 138h28v40l-14 12-14-12z" fill="#0b8168"/><circle cx="198" cy="147" r="3" fill="#fff"/></g><text x="292" y="86">Return window</text><path d="M292 118H524" stroke="#fff" stroke-width="12" stroke-linecap="round"/><path class="draw" pathLength="1" d="M292 118H410" stroke="#0b8168" stroke-width="12" stroke-linecap="round"/><text x="292" y="156">Day 1</text><text x="474" y="156">Day 30</text></svg>`,
  },
  {
    business: 'Ledgerly', badge: 'ledger', color: '#101514', dark: true, customer: 'leo', channel: 'Chat',
    href: '/b2b-software/', linkText: 'See software companies', title: 'Support that knows your bugs and your billing',
    text: "Magpie answers how-to questions from your docs, checks Linear for known bugs and Stripe for the account's charges, and sends the hard ones to the right team.",
    question: 'CSV export has been broken since yesterday. What is going on?',
    answer: 'This is a known bug with exports over 10,000 rows, and the fix is planned for this week. Exporting one month at a time works until then.',
    proof: 'Checked in Linear',
    picture: `<div class="csv"><div style="display:flex;justify-content:space-between"><span>Export fails over 10k rows</span><span>14 customers</span></div><div class="lines">${repeat(72, i => `<i class="${i > 54 ? 'bad' : ''}" style="--n:${i}"></i>`)}</div><div class="track3"><b>Reported</b><b>In progress</b><span>Fix this week</span></div></div>`,
  },
  {
    business: 'Kestrel Pay', badge: 'kestrel', color: '#06382f', dark: true, customer: 'keren', channel: 'Chat',
    href: '/industries/fintech/', linkText: 'See fintech', title: 'Support your customers can trust with money',
    text: "Magpie checks who it's talking to before it looks anything up, and hides card numbers before the AI sees them.",
    question: 'Why is my transfer still pending? I sent it at 6 last night.',
    answer: 'Transfers sent after 5 pm clear the next business day, so yours will land tomorrow morning.',
    proof: 'Fact check passed',
    picture: `<div class="mask"><div><span>What a customer types</span><b>My card 4242 4242 4242 4242</b></div><div><span>What the AI sees</span><b>My card <span class="hid" style="opacity:1;font-size:inherit">[CARD]</span></b></div></div>`,
  },
  {
    business: 'Alder Bay Hotel', badge: 'alder', color: '#13274a', dark: true, customer: 'hana', channel: 'WhatsApp',
    href: '/industries/travel/', linkText: 'See travel and hospitality', title: 'Answers for travelers, in every time zone',
    text: 'Magpie answers booking, change and baggage questions from your own policies at any hour, and hands urgent trips to your team.',
    question: 'Hi! Our flight lands at 1:40. Can we still check in tonight?',
    answer: 'Welcome, Hana! Our front desk is open 24 hours, so you can check in whenever you arrive.',
    proof: 'Answered at 2:03 in the morning',
    picture: `<svg viewBox="0 0 560 236">${[[60,50],[130,96],[210,34],[300,120],[352,44],[420,150],[500,56],[526,176],[86,150]].map(([x, y], i) => `<circle class="star" style="--t:${i * 0.17}s" cx="${x}" cy="${y}" r="${1.6 + (i % 3)}" fill="#fff"/>`).join('')}<path d="M468 60a30 30 0 1 0 28 44 25 25 0 0 1-28-44z" fill="#ffe9a8"/><path class="draw" pathLength="1" style="--t:.2s" d="M20 205Q230-40 520 120" fill="none" stroke="#7fe0c4" stroke-width="2" opacity=".6"/><path class="plane" d="M18 0-8-4-18-15h-5l5 14-9 1-6-6h-4l3 10-3 10h4l6-6 9 1-5 14h5L-8 4z" fill="#fff"/><path d="M0 236v-22h70v-34h44v34h60v-58h52v58h64v-26h56v26h90v-44h40v44h84v22z" fill="#0c1a35"/><g fill="#ffe9a8"><path d="M186 170h8v10h-8zM206 170h8v10h-8zM186 190h8v10h-8zM446 184h8v10h-8zM84 192h8v10h-8z"/></g></svg>`,
  },
  {
    business: 'Westmere College', badge: 'west', color: '#e6e2f5', dark: false, customer: 'noah', channel: 'Chat',
    href: '/industries/education/', linkText: 'See education', title: 'Every student gets an answer tonight',
    text: 'Magpie answers enrollment, billing and how-to questions from your own help content, even at 2 a.m. before a deadline, and passes the rest to your team.',
    question: 'When does spring enrollment close? I still have to finish my application.',
    answer: 'March 15 at midnight. You can finish your application in your student portal.',
    proof: 'From your key dates page, 11:48 PM',
    picture: `<div class="cal"><b>March</b>${repeat(31, i => i === 14 ? `<span><strong style="font-weight:600">15</strong><svg viewBox="0 0 60 40" preserveAspectRatio="xMidYMid meet" aria-hidden="true"><path class="draw" pathLength="1" style="--t:.8s" d="M40 6C22 1 9 10 11 22s20 17 33 10 10-25-8-27-24 5-26 11" fill="none" stroke="#5a3fb0" stroke-width="3" stroke-linecap="round"/></svg></span>`:`<span style="opacity:${i < 14 ? 0.6 : 1}">${i+1}</span>`)}</div>`,
  },
  {
    business: 'Loomstall', badge: 'loom', color: '#0a6f5a', dark: true, customer: 'kofi', channel: 'Email',
    href: '/industries/marketplaces/', linkText: 'See marketplaces', title: 'Support for both sides of your marketplace',
    text: 'Buyers and sellers ask different questions. Magpie answers each from the right help content and sends payouts and disputes to your team.',
    question: "When do I get paid for last week's orders?",
    answer: 'Payouts go out every Monday for orders delivered by Friday.',
    proof: 'From the seller help center',
    picture: `<svg viewBox="0 0 560 236"><g fill="none" stroke="#7fe0c4" stroke-width="3"><path class="flow" d="M150 66C220 66 220 118 280 118S340 66 410 66"/><path class="flow" d="M150 170C220 170 220 118 280 118S340 170 410 170"/></g><g fill="#fff"><path d="M46 40h92a14 14 0 0 1 14 14v26a14 14 0 0 1-14 14H32V54a14 14 0 0 1 14-14z"/><path d="M46 144h92a14 14 0 0 1 14 14v26a14 14 0 0 1-14 14H32v-40a14 14 0 0 1 14-14z"/><rect x="404" y="40" width="128" height="54" rx="10"/><rect x="404" y="144" width="128" height="54" rx="10"/></g><g style="color:#101514"><text x="64" y="72">Buyers</text><text x="64" y="176">Sellers</text><text x="416" y="72">Buyer help</text><text x="416" y="176">Seller help</text></g><g transform="translate(252 90) scale(1.75)"><circle cx="16" cy="16" r="19" fill="#0a6f5a"/><path d="M3.5 28.5V16A12.5 12.5 0 1 1 16 28.5Z" fill="none" stroke="#fff" stroke-width="5"/><circle cx="16" cy="16" r="3.5" fill="#fff"/></g></svg>`,
  },
  {
    business: 'Saltmoor Studio', badge: 'salt', color: '#cbe7ee', dark: false, customer: 'nina', channel: 'Instagram',
    href: '/industries/wellness/', linkText: 'See health and wellness', title: 'Calm, quick answers for your members',
    text: 'Magpie answers membership, booking and billing questions for gyms, studios and wellness brands, and hands anything personal to your team.',
    question: 'Hi! Can I move my 6 pm spin class tomorrow to Thursday?',
    answer: "Yes. You can move a class for free up to 2 hours before it starts, in the app under Bookings. Thursday's spin classes are at 7 am and 6 pm.",
    proof: 'Fact check passed',
    picture: `<div class="wk"><b style="grid-column:2">Wed</b><b>Thu</b><b>Fri</b><b style="grid-row:2;grid-column:1">7 am</b><i></i><i></i><i></i><b style="grid-row:3;grid-column:1">6 pm</b><u></u><i style="grid-column:4;grid-row:3"></i><em>Spin</em></div>`,
  },
];
const useCaseCard = (item, i) => `<article class="uc${item.dark ? ' dk' : ''}" style="--i:${i};background:${item.color}"><div><p class="logo2"><svg aria-hidden="true"><use href="#b-${item.badge}"/></svg>${item.business}</p><h3>${item.title}</h3><p>${item.text}</p><a class="link" href="${item.href}">${item.linkText}</a></div><div class="scene"><div class="pic" aria-hidden="true">${item.picture}</div><div class="talk"><div class="ln an" style="--t:.5s">${face(item.customer, item.channel)}<p class="q">${item.question}</p></div><div class="ln r an" style="--t:1.6s"><p class="a">${item.answer}<span class="dots" aria-hidden="true">${repeat(3, n => `<i style="--n:${n}"></i>`)}</span></p>${MAGPIE_FACE}</div><small class="an" style="--t:3s">${glyph('check')} ${item.proof}</small></div></div></article>`;

const FAQ = [
  ['What is Magpie?', 'Magpie is the AI agent inside MagpieReply. It learns your business from your help center, websites and files, then answers customers on chat, email, WhatsApp and more. Your team can approve its replies, or let it answer on its own.'],
  ['Does it make things up?', "Every reply is checked against your sources before it goes out. If Magpie can't back up an answer, it hands the chat to a person with a short note."],
  ['How long does setup take?', 'Most teams connect their help center and see Magpie answer the same afternoon. There are no flows to draw or scripts to write.'],
  ['Which channels does it work on?', 'Website chat, email, WhatsApp, Instagram, Messenger, Telegram, LINE, TikTok, X and SMS, all in one shared inbox.'],
  ["Can it look up a customer's account?", "Yes. Connect Stripe or Linear in one click. Magpie reads only the records that belong to the customer it's talking to, and it can't change anything."],
  ['What does it cost?', 'Starter is $49 a month and Growth is $149 a month, each with a set number of AI conversations. Larger teams can talk to us about Scale.'],
];

const heroSection = `<section class="hero"><canvas data-f="light" aria-hidden="true"></canvas><div class="floats" aria-hidden="true"><div class="fl fade" style="--l:4%;--y:31%;--k:-70;--d:900ms">${face('hana', 'WhatsApp')}<p>Can we still check in tonight?</p></div><div class="fl fade" style="--l:7.5%;--y:69%;--k:-130;--d:1100ms">${face('jordan', 'Instagram')}<p>Can I return a jacket I wore once?</p></div><div class="fl fade e" style="--l:4%;--y:22%;--k:-110;--d:1000ms">${face('ines', 'Email')}<p>Do you ship to Canada?</p></div><div class="fl fade e" style="--l:6.5%;--y:64%;--k:-60;--d:1200ms">${face('noah', 'Messenger')}<p>When does enrollment close?</p></div></div><div class="crowd fade" aria-hidden="true">${face('hana', 'WhatsApp')}${face('jordan', 'Instagram')}${face('ines', 'Email')}${face('noah', 'Messenger')}</div><h1><span class="up"><span>The AI Helpdesk</span></span><span class="up accent"><span style="--d:90ms">You Can Trust</span></span></h1><p class="lead fade" style="--d:260ms">MagpieReply answers your customers in seconds on whatever app they use. Your team steps in only when a person is needed.</p><div class="actions fade" style="--d:360ms"><a class="btn" href="${LINKS.SIGNUP}">Get started</a><a class="link" href="#tour">See how it works</a></div></section>`;

const channelStrip = `<section class="row"><div class="frame apps" id="apps"><span class="mono">Every app, one inbox</span>${CHANNELS.map(([name, id]) => `<span>${brand(id)}${name}</span>`).join('')}</div></section>`;

const promise = `<section class="row"><div class="frame said"><p id="said">Fast answers don't matter if they're wrong. <span>Magpie only says what your business knows is true.</span></p></div></section>`;

const benefits = `<section class="row"><div class="frame"><div class="head"><h2>Questions answered while you sleep</h2><p class="sub">Magpie learns your business from the content you already have, and hands the chat to your team when a person should step in.</p></div>
<div class="cards">
<div class="card">${tile('book')}<h3>It knows your business</h3><p class="sub">Magpie learns from your help center and website in minutes, so you don't have to write scripts.</p><div class="shot"><div class="bar"><span class="nm">${glyph('search')}Knowledge</span><span>4 sources</span></div><div class="li"><span class="nm">${glyph('book')}<b>Help center</b></span><span class="tag">45 articles</span></div><div class="li"><span class="nm">${glyph('globe')}<b>tidewellcoffee.com</b></span><span class="tag">Read daily</span></div><div class="li"><span class="nm">${glyph('file')}<b>wholesale-terms.pdf</b></span><span class="tag">Ready</span></div><div class="li on"><span class="nm">${glyph('file')}<b>returns-policy.docx</b></span><span class="tag">Reading now</span></div></div></div>
<div class="card">${tile('user')}<h3>It knows your customer</h3><p class="sub">Magpie checks their account before it answers, and it can't change anything there.</p><div class="shot"><div class="bar"><span class="nm">${brand('Stripe')}Stripe charges</span><span>Read only</span></div><div class="li"><span class="nm" style="flex:none">${glyph('card')}<b>Nov 9, 10:02</b></span>$34.00<span class="tag">Paid</span></div><div class="li on"><span class="nm" style="flex:none">${glyph('card')}<b>Nov 9, 10:02</b></span>$34.00<span class="tag w">Duplicate</span></div><div class="li"><span class="nm" style="flex:none">${glyph('card')}<b>Oct 28</b></span>$52.50<span class="tag">Paid</span></div></div></div>
<div class="card">${tile('shield')}<h3>It never makes things up</h3><p class="sub">Every reply is checked against your sources first. If Magpie can't back up an answer, a person sees it before it goes out.</p><div class="shot"><div class="bar"><span class="nm">${glyph('shield')}Fact check</span><span>Passed</span></div><div class="li"><b>Ships to Canada</b><span class="tag">${glyph('check')}Found</span></div><div class="li"><b>Canada Standard is $14</b><span class="tag">${glyph('check')}Found</span></div><div class="li"><b>5 to 10 business days</b><span class="tag">${glyph('check')}Found</span></div></div></div>
<div class="card">${tile('hand')}<h3>It knows when to step back</h3><p class="sub">Hard chats go to your team with the full story, so nobody asks the customer twice.</p><div class="shot"><div class="bar"><span class="nm">${brand('Messenger')}Priya Nair</span><span>Handed off</span></div><div class="say"><div class="ln">${face('priya')}<p class="q">Third late order this month. I want a manager.</p></div><div class="ln r"><p class="a">I'm sorry about that. I've passed this to our team with the full chat.</p>${MAGPIE_FACE}</div><div class="ln">${face('keren')}<span class="sub" style="align-self:center">Assigned to Keren Ito</span></div></div></div></div>
</div><p class="small" style="margin-top:20px">The conversations and records on this page are examples.</p></div></section>`;

const questionStory = `<section class="trip" id="trip"><div class="pin"><div class="head"><h2>Follow one question</h2><p class="sub">Keep scrolling to see what Magpie does between a customer's message and its reply.</p></div><div class="nodes" id="nodes"><svg aria-hidden="true"><path class="t0"/><path class="t1" pathLength="1" stroke-dasharray="1" stroke-dashoffset="0"/><circle id="dot" r="8"/></svg>
<article class="node" style="--x:13%;--y:27%"><div class="hd2">${face('maya', 'WhatsApp', 'lg')}<span style="display:block!important">Maya Chen<br><small class="sub" style="color:inherit;opacity:.7">on WhatsApp</small></span></div><h3>Hi, I got charged twice for order #4821??</h3></article>
<article class="node" style="--x:31.5%;--y:74%"><div class="hd2">${tile('shield')}<h3>Magpie checks who's asking</h3></div><div><span>${glyph('user')}Email</span><span class="tag">Verified</span></div><div><span>${glyph('lock')}Private details</span><span class="tag">Hidden</span></div></article>
<article class="node" style="--x:50%;--y:27%"><div class="hd2">${tile('search')}<h3>It looks up the facts</h3></div><div><span>${brand('Stripe')}Nov 12, $86.00</span><span class="tag">Paid</span></div><div><span>${brand('Stripe')}Nov 12 hold</span><span class="tag">Released</span></div><div><span>${glyph('book')}Help center</span><span class="tag">1 article</span></div></article>
<article class="node" style="--x:68.5%;--y:74%"><div class="hd2">${tile('check')}<h3>It checks its own reply</h3></div><div><span>Charged once</span><span class="tag">Found</span></div><div><span>Second line is a hold</span><span class="tag">Found</span></div><div><span>Drops in 3 to 5 days</span><span class="tag">Found</span></div></article>
<article class="node end" style="--x:87%;--y:27%"><div class="hd2">${MAGPIE_FACE}<h3>The reply goes out</h3></div><p>Sorry for the worry, Maya. You were charged once, $86.00 on Nov 12. The second line is a card hold, and your bank drops it in 3 to 5 days.</p></article></div></div></section>`;

const channelPicker = `<section class="row"><div class="frame split"><div><h2>Meet customers in the app they already use</h2><p class="lead" style="margin-top:20px">Pick an app to see how the chat looks to your customer. On your side, they all land in one list your whole team shares.</p><div class="chips" id="chips">${channelButtons}</div><p style="margin-top:26px"><a class="link" href="${LINKS.DEMO}">Try the live demo</a></p></div><div class="meet"><div class="phone" id="stage" aria-live="polite">${channelChats}</div></div></div></section>`;

const integrations = `<section class="row"><div class="frame"><div class="head"><h2>Connect your tools in one click</h2><p class="sub">Approve MagpieReply on the app's own sign-in page, and Magpie can look things up for the customer it's talking to. It only reads.</p></div><div class="apps2"><div>${brand('Stripe')}<span>Stripe<small>Early access</small></span></div><div>${brand('Linear')}<span>Linear<small>Early access</small></span></div><div>${brand('Slack')}<span>Slack<small>Included</small></span></div><div>${brand('Translate')}<span>Google Translate<small>Included</small></span></div><div>${brand('Dialogflow')}<span>Dialogflow<small>Included</small></span></div><div>${brand('HubSpot')}<span>HubSpot<small>Coming</small></span></div><div>${brand('Shopify')}<span>Shopify<small>Coming</small></span></div></div></div></section>`;

const useCases = `<section class="row" id="uses"><div class="frame" style="padding-bottom:40px"><div class="head" style="margin:0"><h2>MagpieReply for your industry</h2><p class="sub">The same Magpie, tuned to the questions your customers ask most. Here's a typical one from each kind of team.</p></div></div><div class="uses" id="uclist">${USE_CASES.map(useCaseCard).join('')}<p class="small" style="margin-top:28px">These are example businesses. Stripe and Linear lookups are in early access.</p></div></section>`;

const productTour = `<section class="row" id="tour"><div class="frame split"><div><h2>One helpdesk. No add-ons.</h2><div class="list" id="list">${tourList}</div></div><div class="panel"><canvas data-f="dark" aria-hidden="true"></canvas><div class="win" id="win" aria-live="polite">${tourPanels}</div></div></div></section>`;

const calculator = `<section class="row"><div class="frame split"><div><h2>AI you can trust, at a price you can plan</h2><p class="lead" style="margin-top:20px">Move the sliders to match a normal month. You'll see what each plan would cost, extras included, so there's less guesswork before you sign up.</p><p class="sub" style="margin-top:16px">Growth also adds Stripe and Linear lookups, which can be worth it even when Starter costs less.</p></div>
<div class="box"><label for="conv"><span>${glyph('chat')}AI conversations a month</span> <output id="co"></output></label><input id="conv" type="range" min="100" max="3000" step="50" value="600"><label for="seat"><span>${glyph('users')}People on your team</span> <output id="so"></output></label><input id="seat" type="range" min="1" max="25" value="4"><div class="res" id="res" aria-live="polite"></div><p class="small" style="margin-top:14px">Extra seats are $15 a month and extra AI conversations are $0.10 each.</p></div></div></section>`;

const trustSteps = `<section class="row"><div class="frame"><div class="head"><h2>Starts supervised, then earns your trust</h2><p class="sub">Magpie proves itself on your real conversations before it ever answers alone. You decide what it handles and how much it spends.</p></div>
<div class="steps"><article class="s1"><div>${tile('book')}<h3>It learns your business</h3><p>From the help content you already have.</p></div><p class="mono">Help center connected</p></article><article class="s2"><div>${tile('replay')}<h3>It proves itself</h3><p>Magpie replays your real past conversations, and you see how its answers compare with your team.</p></div><p class="mono">Past chats replayed</p></article><article class="s3"><div>${tile('users')}<h3>Your team approves</h3><p>In Draft mode a person checks every reply until you're ready.</p></div><p class="mono">Draft mode on</p></article><article class="s4"><div>${tile('bolt')}<h3>It earns autopilot</h3><p>Turn on Auto inbox by inbox, with a spending cap you set.</p></div><p class="mono">Auto on, $50 cap</p></article></div>
<div class="team" role="img" aria-label="A smiling customer support team wearing headsets"><div><h3>A person is always close by</h3><p class="sub" style="margin-top:8px">Hard chats reach your team with a short note, so nobody asks the customer twice.</p><div class="nm">${face('priya', 'Messenger')}<span>Third late order. The customer asked for a manager.</span></div><div class="nm">${face('keren')}<span>Assigned to Keren Ito</span></div></div></div>
<div class="three"><div>${tile('eye')}<h3>Checked answers</h3><p class="sub">See what Magpie said and which sources it used, for every reply it writes.</p><a class="link" href="/features/tests-and-traces/">Tests and Traces</a></div><div>${tile('lock')}<h3>Their account only</h3><p class="sub">Personal details are hidden from the AI, and each customer sees only their own records.</p><a class="link" href="/security/">Security</a></div><div>${tile('hand')}<h3>You choose the mode</h3><p class="sub">Keep a person on every reply, or let Magpie send what passes its checks.</p><a class="link" href="/features/draft-and-auto/">Draft and Auto</a></div></div></div></section>`;

const pricing = `<section class="row" id="pricing"><div class="frame split" style="align-items:start"><div><h2>Every channel and an AI agent, from $49</h2><p class="lead" style="margin:20px 0 34px">Flat plans with Magpie built in. Conversations your team handles alone are always free.</p><div class="actions"><a class="btn" href="${LINKS.SIGNUP}">Get started</a><a class="link" href="/pricing/">Compare plans</a></div></div>
<div class="price"><div><span class="nm">${glyph('chat')}Starter</span><span>$49 <small>a month</small></span><small class="d">3 seats and 300 AI conversations a month, with every channel in one inbox. Use team approval or full autopilot.</small></div><div><span class="nm">${glyph('chart')}Growth</span><span>$149 <small>a month</small></span><small class="d">10 seats and 1,000 AI conversations a month, plus Stripe and Linear lookups. Proven on your past chats first.</small></div><div><span class="nm">${glyph('globe')}Scale</span><span><a class="link" href="${LINKS.CONTACT}">Talk to us</a></span><small class="d">Everything in Growth, with custom seats and AI volume, onboarding help and volume pricing.</small></div><div><span class="nm">${glyph('user')}Extra seat</span><span>$15 <small>a month</small></span></div><div><span class="nm">${glyph('bolt')}Extra AI conversation</span><span>$0.10 <small>each</small></span></div><p class="small" style="margin-top:16px">These are early access prices.</p></div></div></section>`;

const questions = `<section class="row" id="faq"><div class="frame"><div class="head" style="margin-bottom:48px"><h2>Questions</h2><p class="sub">Something else? Write to <a class="accent" style="text-decoration:underline" href="${LINKS.CONTACT}">hello@magpiereply.com</a>.</p></div><div class="faq">
${FAQ.map(([question, answer], index) => `<details${index ? '' : ' open'}><summary>${question}</summary><p>${answer}</p></details>`).join('')}</div></div></section>`;

const closing = `<section class="hero"><canvas data-f="light" aria-hidden="true"></canvas><h2 class="giant" style="max-width:8.4em">Let Magpie take the first reply</h2><p class="lead">Set up in an afternoon. Your customers will feel the difference tomorrow.</p><div class="actions"><a class="btn" href="${LINKS.SIGNUP}">Get started</a><a class="link" href="${LINKS.CONTACT}">Book a demo</a></div></section>`;

export default {
  path: '/',
  title: 'MagpieReply: The AI Helpdesk You Can Trust',
  description: 'MagpieReply answers your customers in seconds on whatever app they use, and only says what your business knows is true. Your team steps in when a person is needed.',
  shell: {
    fonts: 'family=Familjen+Grotesk:wght@500;600&family=Geist+Mono:wght@400;500&family=Inter:wght@400;500;600',
    styles: ['home.css'],
    scripts: ['home.js'],
    // Marks the page as animated before it's drawn, so nothing flashes. People who ask for less motion get the still page.
    head: "<script>if (!matchMedia('(prefers-reduced-motion: reduce)').matches) document.documentElement.classList.add('js');</script>\n",
    header: sprite + header,
    footer,
  },
  sections: [heroSection, channelStrip, promise, benefits, questionStory, channelPicker, integrations, useCases, productTour, calculator, trustSteps, pricing, questions, closing],
};
