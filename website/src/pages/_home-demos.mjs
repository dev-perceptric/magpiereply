// The four product demos on the homepage: Magpie, the shared inbox, the help center and automations.
// They copy the app's own screens. The people, businesses and records are examples.
import { brand, glyph } from '../kit.mjs';

// Customer photos in assets/faces/.
const FACES = {
  maya: 1130626, jordan: 91227, priya: 3763188, leo: 2379004, sam: 1516680, ana: 2381069,
  keren: 1036623, hana: 1065084, noah: 1222271, nina: 415829, kofi: 614810, ines: 1181686,
};
export const face = (person, channel = '', cls = '') => `<span class="av${cls ? ` ${cls}` : ''}"><img src="/assets/faces/${FACES[person]}.webp" alt="" width="160" height="160">${channel ? `<b>${brand(channel)}</b>` : ''}</span>`;
export const MAGPIE_FACE = '<span class="av mp"><svg aria-hidden="true"><use href="#m"/></svg></span>';

// Each piece comes in after the one before it. Times are in milliseconds.
const after = delay => `style="--d:${delay}ms"`;
const label = (text, tone = '') => `<span class="lbl${tone ? ` ${tone}` : ''}">${text}</span>`;
const heading = (title, right = '') => `<div class="dh"><b>${title}</b>${right}</div>`;
const toggle = isOn => `<span class="sw${isOn ? ' on' : ''}"></span>`;
const customerSays = (person, text, delay) => `<div class="ln fade" ${after(delay)}>${face(person)}<p class="q">${text}</p></div>`;
const magpieSays = (text, delay, extra = '') => `<div class="ln r fade" ${after(delay)}><div class="out"><p class="a">${text}</p>${extra}</div>${MAGPIE_FACE}</div>`;
const demo = (name, columns) => `<div class="win demo ${name}">${columns.join('')}</div>`;

/* ---------- Magpie: the chat on one side, and every step behind the reply on the other ---------- */
const STEPS = [
  ['lock', 'Hid private data', 'Phone number hidden from the AI', '0.1 s'],
  ['book', 'Searched the help center', 'Why do I see two charges?', '0.4 s'],
  ['Stripe', 'Looked up Stripe charges', '$86.00 paid, $86.00 card hold', '0.9 s'],
  ['chat', 'Wrote a reply', 'From 1 article and 2 charges', '1.6 s'],
  ['shield', 'Checked the facts', '3 of 3 claims found', '0.8 s'],
  ['bolt', 'Sent the reply', 'WhatsApp is on Auto', '10:42'],
];
const stepRow = ([mark, title, detail, time], i) => `<div class="step fade" ${after(350 + i * 260)}><span>${mark === 'Stripe' ? brand(mark) : glyph(mark)}</span><p><b>${title}</b>${detail}</p><small>${time}</small></div>`;
export const agentDemo = demo('d-agent', [
  `<div class="col">${`<div class="dh">${face('maya', 'WhatsApp')}<p><b>Maya Chen</b>Order #4821</p>${label('Solved', 'g')}</div>`}<div class="msgs">${[
    customerSays('maya', 'Hi, I got charged twice for order #4821??', 150),
    magpieSays('You were charged once, $86.00 on Nov 12. The second line is a card hold, and your bank drops it in 3 to 5 days.', 1950, `<p class="src">${label(`${glyph('book')}Why do I see two charges?`)}${label(`${brand('Stripe')}2 charges`)}</p>`),
    customerSays('maya', "Oh good. So I don't need to do anything?", 2700),
    magpieSays("Nothing at all. It should be gone by Nov 17, and if it isn't, reply here and our team will look.", 3400),
  ].join('')}</div><div class="write"><span>Magpie is answering this chat</span><i>Take over</i></div></div>`,
  `<div class="col soft">${heading('What Magpie did', '<small>3.8 s</small>')}<div class="steplist">${STEPS.map(stepRow).join('')}</div></div>`,
]);

/* ---------- shared inbox: views, the list, and one open conversation ---------- */
const VIEWS = [['inbox', 'All open', 28], ['user', 'Mine', 6], ['users', 'Unassigned', 3]];
const TEAMS = [['Billing', 4], ['Shipping', 7], ['Wholesale', 2]];
const viewRow = ([mark, name, count], i) => `<span${i ? '' : ' class="on"'}>${glyph(mark)}${name}<small>${count}</small></span>`;
const CHATS = [
  ['priya', 'Messenger', 'Priya Nair', '2m', 'I want to talk to a manager', label('Handed off', 'w')],
  ['maya', 'WhatsApp', 'Maya Chen', '4m', 'I think I was charged twice', label('Magpie drafted', 'g')],
  ['jordan', 'Instagram', 'Jordan Lee', '9m', 'Can I return a bag of beans?', label('Solved by Magpie', 'g')],
  ['leo', 'Email', 'Leo Garcia', '16m', 'My card was declined', label('Magpie drafted', 'g')],
  ['ana', 'Telegram', 'Ana Silva', '21m', 'Do you sell to cafes?', label('Wholesale')],
];
const chatRow = ([person, channel, name, time, text, state], i) => `<div class="chatrow fade${i ? '' : ' on'}" ${after(i * 90)}>${face(person, channel)}<p><b>${name}<small>${time}</small></b><span>${text}</span>${state}</p></div>`;
export const inboxDemo = demo('d-inbox', [
  `<div class="col soft views">${VIEWS.map(viewRow).join('')}<b>Teams</b>${TEAMS.map(([name, count]) => `<span>${name}<small>${count}</small></span>`).join('')}<b>Channels</b>${['WhatsApp', 'Instagram', 'Messenger', 'Email'].map(name => `<span>${brand(name)}${name}</span>`).join('')}</div>`,
  `<div class="col">${heading('All open', '<small>Newest first</small>')}${CHATS.map(chatRow).join('')}</div>`,
  `<div class="col"><div class="dh"><p><b>Priya Nair</b>Assigned to Keren Ito</p>${label('High', 'w')}</div><div class="msgs">${[
    customerSays('priya', 'This is my third late order this month. I want a manager.', 300),
    magpieSays("I'm sorry, Priya. I've passed this to our team with the full chat.", 800),
    `<div class="pn fade" ${after(1400)}><b>${glyph('lock')}Private note from Magpie</b>3 late orders since Nov 3. Wants to talk to a manager.</div>`,
    `<p class="sys fade" ${after(1900)}>Keren Ito picked this up</p>`,
  ].join('')}</div><div class="write reply fade" ${after(2300)}><span>Hi Priya, Keren here. I've looked at all three orders, and<em></em></span><i>Send</i></div></div>`,
]);

/* ---------- help center: your articles, and the page customers see ---------- */
const ARTICLES = [
  ['Why do I see two charges?', 'Billing', 'Published'],
  ['How long does shipping take?', 'Shipping', 'Published'],
  ['Return an opened bag', 'Returns', 'Published'],
  ['Pause your subscription', 'Subscriptions', 'Published'],
  ['Shipping to Canada', 'Shipping', 'Published'],
  ['Wholesale pricing', 'Wholesale', 'Draft'],
];
const articleRow = ([title, category, state], i) => `<div class="artrow fade${i ? '' : ' on'}" ${after(i * 90)}><p><b>${title}</b>${category}</p>${label(state, state === 'Draft' ? '' : 'g')}</div>`;
export const helpDemo = demo('d-help', [
  `<div class="col">${heading('Articles', '<i class="btn2">New article</i>')}${ARTICLES.map(articleRow).join('')}<div class="langs">${glyph('globe')}English, Español, Français</div></div>`,
  `<div class="col soft site"><div class="url">${glyph('lock')}help.tidewellcoffee.com</div><div class="page"><p class="brandrow"><svg aria-hidden="true"><use href="#b-tide"/></svg><b>Tidewell Help</b></p><div class="find fade" ${after(250)}>${glyph('search')}two charges</div><div class="article fade" ${after(700)}><small>Billing</small><h4>Why do I see two charges?</h4><p>When you order, your bank sets the money aside first. That's called a card hold, and it can look like a second charge.</p><p>You only pay once. The hold drops off in 3 to 5 days, and there's nothing you need to do.</p></div><div class="ask fade" ${after(1500)}><small>Magpie answers from this article too</small>${customerSays('sam', 'Why was I billed two times?', 1800)}${magpieSays('You were only billed once. The other line is a card hold, and it drops off in 3 to 5 days.', 2400)}</div></div></div>`,
]);

/* ---------- automations: your rules, and one rule opened up ---------- */
const RULES = [['Refund questions', true], ['Asks for a manager', true], ['Wholesale orders', true], ['Late deliveries', true], ['Cancel a subscription', true], ['After hours reply', false]];
const ruleRow = ([name, isOn], i) => `<div class="rulerow fade${i ? '' : ' on'}" ${after(i * 90)}>${name}${toggle(isOn)}</div>`;
const part = (word, rows, delay) => `<div class="part fade" ${after(delay)}><b>${word}</b><div>${rows.map(row => `<p>${row}</p>`).join('')}</div></div>`;
export const rulesDemo = demo('d-rules', [
  `<div class="col">${heading('Rules', '<i class="btn2">Add</i>')}${RULES.map(ruleRow).join('')}</div>`,
  `<div class="col soft">${heading('Refund questions', toggle(true))}<div class="build">${[
    part('When', [`${glyph('chat')}A customer sends a message`], 250),
    part('If', [`Message contains ${label('refund')} or ${label('charged twice')}`, `Inbox is ${label(`${brand('WhatsApp')}WhatsApp`)} or ${label(`${brand('Email')}Email`)}`], 650),
    part('Then', [`${glyph('users')}Assign to <strong>Billing</strong>`, `${glyph('tag')}Add the label <strong>refund</strong>`, `${glyph('bolt')}Set priority to <strong>High</strong>`], 1050),
  ].join('')}</div><div class="ran fade" ${after(1700)}><small>Just ran on</small><div>${face('maya', 'WhatsApp')}<p><b>Maya Chen</b>I got charged twice for order #4821??</p></div><p class="marks">${['Billing', 'refund', 'High'].map((text, i) => `<span class="fade" ${after(2100 + i * 260)}>${label(text, text === 'High' ? 'w' : 'g')}</span>`).join('')}</p></div></div>`,
]);
