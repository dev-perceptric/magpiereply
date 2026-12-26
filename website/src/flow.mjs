// Animated journeys: one customer's question from the message to the last reply, played step by step.
// assets/site.js plays every [data-flows] box. In the HTML it reads:
//   data-from="2" (and data-until="4")  shown from step 2 (up to step 4)
//   data-on="2 3"                       marked "now" during steps 2 and 3
// Without JavaScript, and with reduced motion, each journey shows its finished state.
import { esc, icon, logo, mark } from './kit.mjs';
import { section, stateTag } from './sections.mjs';
import * as V from './visuals.mjs';

const first = name => name.split(' ')[0];
const isApp = name => ['stripe', 'linear', 'shopify', 'hubspot', 'slack', 'googletranslate'].includes(name);
const markOf = name => (isApp(name) ? logo(name) : icon(name));

// Where Magpie can look. The last two are on the way.
const PLACES = [['globe', 'Website'], ['book', 'Help center'], ['file', 'Files'], ['list', 'Procedures', 'Early access'], ['stripe', 'Stripe', 'Early access'], ['linear', 'Linear', 'Early access'], ['shopify', 'Shopify', 'Coming'], ['hubspot', 'HubSpot', 'Coming']];
const PLACE_NAMES = { globe: 'your website', book: 'your help center', file: 'your files', list: 'your procedure', stripe: 'Stripe', linear: 'Linear' };
const VIA = { chat: 'in the website chat', email: 'by email', whatsapp: 'on WhatsApp', instagram: 'on Instagram', messenger: 'on Messenger', sms: 'by SMS', telegram: 'on Telegram' };

const packet = (content, on, back = false) => `<i class="packet${back ? ' back' : ''}" data-on="${on}">${content}</i>`;
const wire = (packets, cls = '') => `<div class="fl-wire ${cls}" aria-hidden="true">${packets.join('')}</div>`;
const bubble = (who, face, text, from) => `<div class="fl-msg ${who}" data-from="${from}">${face}<p>${text}</p></div>`;

// The steps of one story, in order. at: the part a phone shows. ms: how long it stays.
function stepsOf({ customer: [name, ch], verify, look = [], seen, facts, person, asked }) {
  const steps = [{ key: 'message', at: 'c', ms: 2800, title: 'Message', text: `<b>${first(name)} writes ${VIA[ch]}.</b> Magpie gets the message right away.` }];
  if (verify === 'code') steps.push({ key: 'verify', at: 'm', ms: 3400, title: 'Identity', text: `<b>Magpie checks who is writing.</b> ${first(name)} confirms with a 6-digit code sent by email, so Magpie only opens the right customer's records.` });
  if (verify === 'app') steps.push({ key: 'verify', at: 'm', ms: 3400, title: 'Identity', text: `<b>Magpie checks who is writing.</b> ${first(name)} is signed in to your app, so Magpie only opens that customer's records.` });
  if (asked) steps.push({ key: 'asked', at: 'm', ms: 3400, title: 'Decision', text: `<b>Magpie sees that a person is needed.</b> ${asked}` });
  if (look.length) {
    steps.push({ key: 'search', at: 's', ms: 2800, title: 'Search', text: '<b>Magpie looks for the answer.</b> It searches your content and the apps you connected.' });
    steps.push({ key: 'source', at: 's', ms: 3800, title: 'Source', text: `<b>It finds the answer in ${PLACE_NAMES[look[0]]}.</b> ${seen}` });
  }
  if (facts) steps.push({ key: 'facts', at: 'm', ms: 3600, title: 'Fact check', text: '<b>Magpie checks each fact.</b> Everything it plans to say has to match a source. If something doesn\'t, a person reads the reply first.' });
  steps.push({ key: 'reply', at: 'c', ms: 4000, title: 'Reply', text: `<b>Magpie replies ${VIA[ch]}.</b> In Draft mode, your team approves the reply before it goes out.` });
  if (person) {
    steps.push({ key: 'handoff', at: 't', ms: 3800, title: 'Handoff', text: `<b>${first(person.name)} from ${person.team} gets the chat.</b> ${person.why}` });
    steps.push({ key: 'answer', at: 'c', ms: 4600, title: 'Team reply', text: `<b>${first(person.name)} replies in the same chat.</b> ${first(name)} doesn't have to explain it again.` });
  }
  return steps;
}

// The numbered bar above a journey, with one line of explanation for the step that's playing.
const footer = steps =>
  `<ol class="fl-steps" style="--steps:${steps.length}">${steps.map((step, index) => `<li><button type="button" data-step="${index}" style="--ms:${step.ms}ms"><i></i><span>${index + 1}. ${step.title}</span></button><p data-on="${index}">${step.text}</p></li>`).join('')}</ol>`;

const states = steps => `data-steps="${steps.map(step => `${step.at}:${step.ms}`).join(' ')}"`;

function board(story) {
  const { customer: [name, ch], q, verify, look = [], screen, facts = [], a, person, asked } = story;
  const steps = stepsOf(story);
  const at = key => steps.findIndex(step => step.key === key);
  const last = steps.length - 1;
  const face = V.avatar(name, { size: 'sm' });
  const chat = [
    bubble('in', face, q, 0),
    verify === 'code' ? `<div class="fl-sys" data-from="${at('verify')}">${icon('check')}Email confirmed with a code</div>` : '',
    `<div class="fl-turn"><div class="fl-dots" data-on="${steps.map((_, index) => index).filter(index => index > 0 && index < at('reply')).join(' ')}"><i></i><i></i><i></i></div>${bubble('out', V.avatar('Magpie', { bot: true, size: 'sm' }), a, at('reply'))}</div>`,
    person ? `<div class="fl-sys" data-from="${at('answer')}">${first(person.name)} from ${person.team} joined</div>${bubble('out team', V.avatar(person.name, { size: 'sm' }), person.reply, at('answer'))}` : '',
  ].join('');

  const log = [
    verify ? [verify === 'code' ? 'Email confirmed' : 'Signed in to your app', 'verify'] : null,
    asked ? ['A person is needed', 'asked'] : null,
    ...look.map(place => [`Read ${PLACE_NAMES[place].replace('your ', '')}`, 'source']),
    ...facts.map(fact => [fact, 'facts']),
    ['Reply sent', 'reply'],
    person ? [`Summary sent to ${first(person.name)}`, 'handoff'] : null,
  ].filter(Boolean);
  const order = {};
  const lines = log.map(([text, key]) => {
    order[key] = (order[key] ?? -1) + 1;
    return `<li data-from="${at(key)}" style="--n:${order[key]}">${icon('check')}<span>${text}</span></li>`;
  }).join('');
  const thinking = steps.map((_, index) => index).filter(index => index > 0 && index < at('reply')).join(' ');

  const places = PLACES.map(([key, label, state], index) => {
    const hit = look.includes(key);
    return `<li class="${state === 'Coming' ? 'soon' : ''}"${hit ? ` data-hit="${at('source')}"` : ''} data-on="${state === 'Coming' ? '' : at('search')}" style="--n:${index}">${markOf(key)}<span>${label}${state ? `<small>${state}</small>` : ''}</span>${hit ? `<em>${icon('check')}</em>` : ''}</li>`;
  }).join('');
  const note = person ? `<div class="fl-screen" data-from="${at('handoff')}">${V.card({ title: `Summary for ${first(person.name)}`, iconName: 'hand', right: V.pill('Team only'), body: `<div class="fl-note"><p>${person.note}</p><div>${V.avatar(name, { size: 'sm', ch })}<span>${name}</span>${icon('arrow')}${V.avatar(person.name, { size: 'sm' })}<span>${person.name}</span></div></div>` })}</div>` : '';
  const source = screen ? `<div class="fl-screen" data-from="${at('source')}"${person ? ` data-until="${at('handoff') - 1}"` : ''}>${screen}</div>` : '';

  const found = look.length ? markOf(look[0]) : '';
  return `<div class="flow" ${states(steps)} data-at="${steps[last].at}">${footer(steps)}<div class="fl-map" aria-hidden="true"><span class="n-c">${V.avatar(name, { ch })}</span><s></s><span class="n-m">${mark('#fff')}</span><s></s><span class="n-s">${found || icon('hand')}</span><s></s><span class="n-t">${person ? V.avatar(person.name) : icon('users')}</span></div>
<div class="fl-board" aria-hidden="true"><div class="fl-col fl-c"><div class="fl-card"><div class="fl-head">${V.avatar(name, { size: 'lg', ch })}<div><b>${name}</b><small>${V.channelName(ch)}</small></div></div><div class="fl-chat">${chat}</div></div></div>
${wire([packet(V.channelMark(ch), 0), packet(icon('check'), at('reply'), true), person ? packet(icon('chat'), at('answer'), true) : ''])}
<div class="fl-col fl-m"><div class="fl-card fl-magpie"><div class="fl-head"><span class="fl-mark" data-on="${thinking}">${mark('#fff')}</span><div><b>Magpie</b><small>AI agent</small></div></div><ul>${lines}</ul></div>${wire([person ? packet(icon('hand'), at('handoff')) : ''], 'down')}<div class="fl-card fl-mate"${person ? ` data-hit="${at('handoff')}"` : ''}>${person ? V.avatar(person.name, { size: 'lg' }) : `<span class="fl-pile">${['Dana Kim', 'Tom Reyes', 'Grace Liu'].map(mate => V.avatar(mate)).join('')}</span>`}<div><b>${person ? person.name : 'Your team'}</b><small>${person ? person.team : 'Can join at any time'}</small></div></div></div>
${wire([look.length ? packet(icon('search'), at('search')) : '', look.length ? packet(found, at('source'), true) : ''])}
<div class="fl-col fl-s"><div class="fl-card"><div class="fl-title">Where Magpie can look</div><ul class="fl-places">${places}</ul></div><div class="fl-slot"><div class="fl-empty"><i></i><i></i><i></i></div>${source}${note}</div></div></div></div>`;
}

const player = (cls, tabs, label, panels) =>
  `<div class="flows ui ${cls}" data-flows><div class="fl-tabs" role="group" aria-label="${label}">${tabs.join('')}</div><div class="cycle-panels">${panels.map((panel, index) => `<div class="${index ? '' : 'on'}">${panel}</div>`).join('')}</div><button type="button" class="fl-play" data-play>${icon('pause')}<span>Pause</span></button></div>`;

// flow({ title, lead, stories }): the full journey. stories:
// [{ tab, customer: [name, channel], q, verify: 'code' | 'app', look: [place], seen, screen, facts, a, asked, person: { name, team, why, note, reply } }]
export const flow = ({ title = 'See how Magpie <em>handles a question</em>', lead = 'Follow a customer from the first message to the last reply. Pick another example at any time.', stories }) =>
  section({
    title,
    lead,
    inner: player('by-story', stories.map((story, index) => `<button type="button" aria-pressed="${index === 0}">${V.avatar(story.customer[0], { size: 'sm' })}${story.tab}</button>`), 'Example questions', stories.map(board)),
  });

/* ---------- one app at a time ---------- */
const table = rows => `<div class="ui-lines">${rows.map(([ic, name, sub, right]) => `<div>${ic ? `<span class="ico">${ic}</span>` : ''}<div><b>${name}</b>${sub ? `<small>${sub}</small>` : ''}</div>${right ? `<span class="r">${right}</span>` : ''}</div>`).join('')}</div>`;
const slackLine = (face, name, text, tag = '') => `<div class="fl-slack">${face}<div><b>${name}</b>${tag}<p>${text}</p></div></div>`;

const APPS = [
  {
    app: 'stripe', name: 'Stripe', state: 'beta', title: 'Look up a payment in Stripe',
    points: ['Explains each charge, with its date and amount', 'Finds double payments and tells your team', 'Only opens the records of the customer who is writing'],
    customer: ['Maya Chen', 'whatsapp'], q: 'Was I charged twice for order #4821?',
    screen: V.stripeCharges({ rows: [['Order #4821', 'Nov 12, 10:02', '$86.00', 'Paid', false], ['Order #4821', 'Nov 12, 10:02', 'Hold', 'Released', true]] }),
    a: 'You were charged once, $86.00 on November 12. The second line is a card hold that your bank has already released.',
    steps: ['<b>Maya asks about a payment.</b> The question comes in on WhatsApp.', "<b>Magpie opens Maya's charges in Stripe.</b> It can read them, and it can't change them.", '<b>Magpie explains what it found.</b> Refunds stay with your team.'],
  },
  {
    app: 'linear', name: 'Linear', state: 'beta', title: 'Check a bug in Linear',
    points: ['Finds the matching issue from a plain description', 'Tells the customer if a fix is planned', 'Keeps issue links and internal comments private'],
    customer: ['Alex Kim', 'chat'], q: 'The CSV export stops halfway. Is it just me?',
    screen: V.linearIssue(),
    a: "It isn't just you. This is a known bug with large exports, and the fix is planned for this week.",
    steps: ['<b>Alex reports a problem.</b> The message comes from your website chat.', '<b>Magpie looks for the bug in Linear.</b> It finds an open issue that matches.', '<b>Magpie shares the status in plain words.</b> A new bug would go to your team.'],
  },
  {
    app: 'slack', name: 'Slack', state: 'live', title: 'Reply to customers from Slack',
    points: ['Each new conversation opens a thread in your channel', 'Your team replies in the thread', 'The customer gets the answer on the app they used'],
    customer: ['Priya Nair', 'messenger'], q: 'My order is late again. Can I talk to someone?', by: 'Keren Ito',
    screen: V.card({ title: '#customer-support', logoName: 'slack', right: '<span class="ui-label">Slack</span>', body: `${slackLine(`<span class="ui-av">${icon('chat')}</span>`, 'MagpieReply', 'Priya Nair on Messenger: "My order is late again. Can I talk to someone?"', V.pill('App'))}${slackLine(V.avatar('Keren Ito'), 'Keren Ito', "Hi Priya, I'm sorry. I'm sending a new one today, free of charge.")}` }),
    a: "Hi Priya, I'm sorry. I'm sending a new one today, free of charge.",
    steps: ['<b>Priya asks for a person.</b> The message comes in on Messenger.', '<b>The chat opens as a thread in Slack.</b> Keren answers it there.', "<b>Priya gets Keren's reply on Messenger.</b> Nobody has to switch apps."],
  },
  {
    app: 'googletranslate', name: 'Google Translate', state: 'live', title: 'Read messages in other languages',
    points: ['Your team translates a message in one click', 'The original stays in the conversation', 'Help articles can be published in several languages'],
    customer: ['Diego Ruiz', 'email'], q: '¿Hacen envíos a México?', by: 'Dana Kim',
    screen: V.card({ title: 'Translate message', logoName: 'googletranslate', body: `<div class="fl-note"><small>Spanish</small><p>¿Hacen envíos a México?</p><small>English</small><p class="hi">Do you ship to Mexico?</p></div>` }),
    a: 'Hola Diego, sí. Los envíos a México tardan de 7 a 12 días hábiles.',
    steps: ['<b>Diego writes in Spanish.</b> The email arrives in your inbox.', '<b>Dana clicks Translate.</b> The English version appears under the message.', '<b>Dana knows what Diego needs, and replies.</b> Magpie can help write the draft.'],
  },
  {
    app: 'shopify', name: 'Shopify', state: 'soon', title: 'Track an order in Shopify',
    points: ['Finds the order for the shopper who is writing', 'Explains the shipping status', "We're building this now, and it isn't available yet"],
    customer: ['Jordan Lee', 'instagram'], q: 'Where is my order #4790?',
    screen: V.card({ title: 'Order #4790', logoName: 'shopify', right: V.pill('On its way', 'blue'), body: table([[icon('cart'), 'Harbor parka, size M', '1 item', '$148.00'], [icon('check'), 'Packed', 'Nov 10'], [icon('truck'), 'With the carrier', 'Arrives Thursday, Nov 14']]) }),
    a: "It's with the carrier now, and it should arrive on Thursday, November 14.",
    steps: ['<b>Jordan asks about an order.</b> The message comes in on Instagram.', '<b>Magpie will find the order in Shopify.</b> This is a preview of what we\'re building.', '<b>Magpie will explain where the order is.</b> Until then, these questions go to your team.'],
  },
  {
    app: 'hubspot', name: 'HubSpot', state: 'soon', title: 'See the account in HubSpot',
    points: ["Shows the customer's company and plan", 'Finds the person who looks after the account', "We're building this now, and it isn't available yet"],
    customer: ['Elena Rossi', 'email'], q: 'We want to add 40 seats. Who can help us?',
    screen: V.card({ title: 'Brightline', logoName: 'hubspot', right: V.pill('Customer', 'green'), body: table([[icon('users'), 'Company size', '120 people'], [icon('dollar'), 'Open deal', 'Team plan, 40 seats'], [V.avatar('Dana Kim', { size: 'sm' }), 'Dana Kim', 'Account owner']]) }),
    a: "Dana looks after your account. I've passed this on, and Dana will reply here.",
    steps: ['<b>Elena wants to buy more seats.</b> The message comes in by email.', '<b>Magpie will find the account in HubSpot.</b> This is a preview of what we\'re building.', '<b>Magpie will pass the chat to the account owner.</b> Until then, you can use rules for this.'],
  },
];

function appPanel({ app, state, title, points, customer: [name, ch], q, by, screen, a, steps }) {
  const list = steps.map((text, index) => ({ at: 'm', ms: 4200, title: ['Question', 'Lookup', 'Reply'][index], text }));
  const author = by ? V.avatar(by, { size: 'sm' }) : V.avatar('Magpie', { bot: true, size: 'sm' });
  return `<div class="flow app" ${states(list)} data-at="m">${footer(list)}<div class="fl-split"><div class="fl-about"><span class="fl-logo">${logo(app)}</span>${stateTag(state)}<h3>${title}</h3><ul>${points.map(point => `<li>${icon('check')}${point}</li>`).join('')}</ul></div><div class="fl-play-area" aria-hidden="true">${bubble('in', V.avatar(name, { ch }), q, 0)}${wire([packet(icon('search'), 1)], 'down')}<div class="fl-screen" data-from="1">${screen}</div>${wire([packet(logo(app), 2)], 'down')}${bubble(`out${by ? ' team' : ''}`, author, a, 2)}</div></div></div>`;
}

// appFlows({ title, lead, ctas }): the same idea for one app at a time.
export const appFlows = ({ title = 'See Magpie work <em>with your apps</em>', lead = 'Each example shows what the customer asks, what happens in the app and what the customer gets back.', ctas = [['See all integrations', '/integrations/', 'link']] } = {}) =>
  section({
    title,
    lead,
    ctas,
    inner: player('by-app', APPS.map((item, index) => `<button type="button" aria-pressed="${index === 0}">${logo(item.app)}${item.name}</button>`), 'Apps', APPS.map(appPanel)),
  });
