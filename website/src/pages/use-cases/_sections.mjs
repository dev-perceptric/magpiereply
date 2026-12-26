// The sections every industry and use case page shares. Each page brings its own questions, sources and teams,
// so a reader sees what Magpie does for a business like theirs. Moving parts run from data-cycle (assets/site.js).
import { esc, icon, logo, mark, tile } from '../../kit.mjs';
import { ruled, section, stage, stateTag } from '../../sections.mjs';
import * as V from '../../visuals.mjs';
import { procedureCard } from '../product/_agent-visuals.mjs';
import { knowledgeCard } from './_visuals.mjs';

const APP_NAMES = new Set(['stripe', 'linear', 'shopify', 'hubspot', 'slack', 'googletranslate', 'dialogflow']);
// A source's mark: an app's logo, or a line icon for a page, article or file.
const sourceMark = name => (APP_NAMES.has(name) ? logo(name) : icon(name));

/* ---------- the chat in the opening ---------- */
// chats: [{ tab, icon, name, ch, q, source: [mark, name], a, result, person }]. person: true when the chat goes to the team.
export function chatDemo({ brand, chats }) {
  const tabs = chats.map((chat, index) => `<button type="button" aria-pressed="${index === 0}">${icon(chat.icon)}${chat.tab}</button>`).join('');
  const panels = chats.map((chat, index) => {
    const [name, text] = chat.source;
    const steps = [
      `<div class="ui-msg in"><span class="meta">${chat.name} · ${V.channelName(chat.ch)}</span>${chat.q}</div>`,
      `<div class="read">${sourceMark(name)}<span>${chat.person ? text : `Reading <b>${text}</b>`}</span><i></i></div>`,
      `<div class="ui-msg out"><span class="meta">Magpie</span>${chat.a}</div>`,
      `<div class="done${chat.person ? ' person' : ''}">${icon(chat.person ? 'hand' : 'check')}<span>${chat.result}</span></div>`,
    ];
    return `<div class="${index ? '' : 'on'}">${steps.map((step, order) => `<div class="beat" style="--b:${order}">${step}</div>`).join('')}</div>`;
  }).join('');
  return `<div class="ui live" data-cycle="9000"><div class="live-tabs" role="group" aria-label="Example conversations">${tabs}</div><div class="live-win"><div class="live-top">${V.avatar(brand.title, { color: brand.color })}<div><b>${esc(brand.title)}</b><small>Answered by Magpie</small></div></div><div class="cycle-panels">${panels}</div></div></div>`;
}

/* ---------- what Magpie does ---------- */
// items: [{ icon, title, text, asks: [question] }]
export const jobs = ({ title, lead, items }) =>
  section({
    title,
    lead,
    inner: ruled(items.map(item => `${tile(item.icon)}<h3>${item.title}</h3><p class="sub">${item.text}</p><div class="asks"><small>Customers write</small>${item.asks.map(ask => `<p>${ask}</p>`).join('')}</div>`), 3, 'jobs3'),
  });

/* ---------- who handles what ---------- */
// answers: [[question, mark, source, state]], team: [[icon, title, reason]]
export function duties({ title = 'What Magpie answers, <em>and what your team handles</em>', lead = 'Magpie answers when your content or a connected app has the facts. Everything else goes to a person, with a short summary of the chat.', answers, team }) {
  const left = answers.map(([question, name, source, state]) => `<li><p>${question}</p><span class="from">${sourceMark(name)}${source}${state ? stateTag(state) : ''}</span></li>`).join('');
  const right = team.map(([name, heading, reason]) => `<li>${tile(name)}<div><b>${heading}</b><p>${reason}</p></div></li>`).join('');
  return section({
    title,
    lead,
    inner: `<div class="duties"><div class="mine rv"><h3>${mark()}Magpie answers</h3><div class="cols"><span>A customer asks</span><span>Magpie answers from</span></div><ul>${left}</ul></div><div class="yours rv" style="--d:120ms"><h3>${icon('users')}Your team handles</h3><ul>${right}</ul></div></div>`,
  });
}

/* ---------- one question, step by step ---------- */
// follow: { name, ch, q, sources: [{ icon | app, name, sub, tag }], claims: [text], a, team, summary }
export function walkthrough({ follow, tone }) {
  const steps = [
    ['chat', 'A customer sends a message', 'It can come from your website, email, WhatsApp or any other channel you connect.'],
    ['search', 'Magpie looks for the answer', 'It searches your website, help articles and files, and any app you connected.'],
    ['shield', 'Magpie checks each fact', 'Every claim in the reply has to match one of your sources. If one doesn\'t, a person reads the reply first.'],
    ['users', 'The reply goes out, or a person joins', 'In Auto mode Magpie sends the reply. In Draft mode your team approves it. If the customer needs a person, your team gets the chat and a summary.'],
  ];
  const screens = [
    V.card({ title: follow.name, iconName: 'chat', right: V.pill(`${V.channelMark(follow.ch)}${V.channelName(follow.ch)}`), body: `<div class="ui-msgs" style="padding:18px 16px">${V.msgIn(follow.q)}</div>` }),
    `<div class="scan">${V.sources(follow.sources)}</div>`,
    V.factCheck({ claims: follow.claims.map(claim => [claim, true]) }),
    `<div class="outcomes">${V.card({ title: 'Reply sent', iconName: 'check', right: V.pill('Auto mode', 'blue'), body: `<div class="ui-msgs" style="padding:14px 16px">${V.msgOut(follow.a, 'Magpie')}</div>` })}${V.card({ title: `Or passed to ${follow.team}`, iconName: 'hand', right: V.pill('Summary'), body: `<div class="ui-card-b" style="font-size:12.5px;line-height:1.5">${follow.summary}</div>` })}</div>`,
  ];
  const list = steps.map(([name, heading, text], index) => `<li><button type="button" aria-pressed="${index === 0}">${tile(name)}<span><b>${index + 1}. ${heading}</b><small>${text}</small></span></button></li>`).join('');
  return section({
    title: 'How Magpie <em>answers a question</em>',
    lead: "Here's what happens between a customer's message and the reply.",
    inner: `<div class="walk" data-cycle="5000"><ol>${list}</ol>${stage({ tone, content: `<div class="cycle-panels ui">${screens.map((screen, index) => `<div class="${index ? '' : 'on'}">${screen}</div>`).join('')}</div>` })}</div>`,
  });
}

/* ---------- the tools, in a row that scrolls sideways ---------- */
const CASCADE = [['chat', 'Website chat'], ['whatsapp', 'WhatsApp'], ['instagram', 'Instagram'], ['messenger', 'Messenger'], ['email', 'Email']];
const TICKETS = [['Maya Chen', 'Charged twice', 'Draft ready', 'blue'], ['Sam Patel', 'Shipping to Canada', 'Solved', 'green'], ['Priya Nair', 'Third late order', 'With your team', 'amber'], ['Leo Garcia', 'Gift wrapping', 'Solved', 'green'], ['Ana Souza', 'Size question', 'Solved', 'green']];
const HELLOS = ['Hola', 'Bonjour', 'Hello', 'Olá', 'Ciao', 'Hallo', 'Xin chào', 'Hej', 'Cześć', '안녕하세요', 'こんにちは', 'Merhaba'];

const TOOLS = [
  { title: 'Training', text: 'Add your website, help articles and files. Magpie reads them and answers from what they say.', href: '/features/knowledge/', visual: knowledgeCard({ rows: [['globe', 'yourwebsite.com', '32 pages', 'Read daily'], ['book', 'Help center', '45 articles', 'Synced'], ['file', 'Price list.pdf', '6 pages', 'Ready'], ['file', 'Policies.docx', 'Word file', 'Ready']] }) },
  { title: 'Channels', text: 'One agent replies on website chat, email, WhatsApp, Instagram, Messenger and more.', href: '/channels/', visual: `<div class="cascade ui">${CASCADE.map(([ch, name]) => `<div><span class="ico">${V.channelMark(ch)}</span><b>${name}</b></div>`).join('')}</div>` },
  { title: 'Procedures', state: 'beta', text: 'Write the steps for a common task in plain words, and Magpie follows them in the same order every time.', href: '/features/procedures/', visual: procedureCard({ title: 'Charged twice', when: 'The customer was charged twice.', steps: [['look', "Find the customer's recent charges", { app: 'stripe' }], ['if', 'Two charges match'], ['hand', 'Pass it on for a refund', { team: 'Billing', inside: true }]] }) },
  { title: 'Shared inbox', text: 'Your team sees every conversation in one list, including what Magpie solved and what needs a person.', href: '/inbox/', visual: V.card({ title: 'Inbox', iconName: 'inbox', right: '<span class="ui-label">Today</span>', body: `<div class="ui-lines">${TICKETS.map(([name, text, status, tone]) => `<div>${V.avatar(name, { size: 'sm' })}<div><b>${name}</b><small>${text}</small></div><span class="r">${V.pill(status, tone)}</span></div>`).join('')}</div>` }) },
  { title: 'Testing', text: 'Magpie answers your past conversations again, so you can compare its replies with your team\'s before it goes live.', href: '/features/tests-and-traces/', visual: V.replay() },
  { title: 'Help center in many languages', text: 'Publish your articles in every language your customers read. Magpie uses each version you publish.', href: '/help-center/', visual: `<div class="hellos">${HELLOS.map(word => `<span${word === 'Hello' ? ' class="on"' : ''}>${word}</span>`).join('')}</div>` },
];

export const toolkit = () =>
  section({
    title: 'Tools to train, run <em>and improve Magpie</em>',
    lead: 'You can set all of this up yourself in the app, without writing code.',
    inner: `<div class="tools" data-strip><div class="tools-row" tabindex="0" role="region" aria-label="MagpieReply tools">${TOOLS.map(tool => `<article><div class="tools-vis" aria-hidden="true">${tool.visual}</div><h3>${tool.title}${stateTag(tool.state)}</h3><p class="sub">${tool.text}</p><a class="link" href="${tool.href}">Learn more</a></article>`).join('')}</div><div class="tools-nav"><button type="button" data-move="-1" aria-label="Previous tools">${icon('arrow')}</button><button type="button" data-move="1" aria-label="More tools">${icon('arrow')}</button></div></div>`,
  });

/* ---------- how the apps connect ---------- */
const WRITE_ON = [['chat', 'Website chat'], ['email', 'Email'], ['whatsapp', 'WhatsApp'], ['instagram', 'Instagram'], ['messenger', 'Messenger'], ['telegram', 'Telegram'], ['tiktok', 'TikTok'], ['sms', 'SMS']];
const LOOK_IN = [['globe', 'Your website'], ['book', 'Your help center'], ['file', 'Your files'], ['stripe', 'Stripe', 'beta', 'Charges'], ['linear', 'Linear', 'beta', 'Known bugs'], ['shopify', 'Shopify', 'soon', 'Orders'], ['hubspot', 'HubSpot', 'soon', 'Accounts']];

export function appMap({ lead = 'Customers write on the channels they already use. Magpie looks for the answer in your content and connected apps, then replies on the same channel.' } = {}) {
  const channels = WRITE_ON.map(([ch, name]) => `<li><span class="ico">${V.channelMark(ch)}</span>${name}</li>`).join('');
  const sources = LOOK_IN.map(([name, text, state, what]) => `<li><span class="ico">${sourceMark(name)}</span><span>${text}${what ? `<small>${what}</small>` : ''}</span>${stateTag(state)}</li>`).join('');
  return section({
    title: 'How Magpie connects <em>to your channels and apps</em>',
    lead,
    ctas: [['See all integrations', '/integrations/', 'link']],
    inner: `<div class="map"><div class="map-side"><h3>Customers write on</h3><ul class="two">${channels}</ul></div><div class="wire" aria-hidden="true"><i></i><i></i></div><div class="map-mid"><span>${mark('#fff')}</span><b>Magpie</b><p>Finds the answer, checks it and replies</p></div><div class="wire" aria-hidden="true"><i></i><i></i></div><div class="map-side"><h3>Magpie looks in</h3><ul>${sources}</ul></div></div><p class="sub map-note">Magpie can read from Stripe and Linear, and it can't change anything there. Your team can also reply from Slack and translate messages with Google Translate.</p>`,
  });
}
