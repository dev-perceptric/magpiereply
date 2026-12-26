// Every feature of MagpieReply on the homepage, one card each: eight large cards with a screen, then smaller ones.
import { callCard } from '../call.mjs';
import { brand, icon } from '../kit.mjs';
import { stateTag } from '../sections.mjs';
import { inboxList } from './_home-demos.mjs';
import { chip, mini, note, portrait, row, steps } from './_home-build.mjs';

const q = words => `<p class="q">${words}</p>`;
const a = words => `<p class="a">${words}</p>`;
const found = (claim, source) => row(icon('check'), claim, note(source));

/* ---------- procedures: three examples that take turns ---------- */
const PROCEDURES = [
  ['card', 'Charged twice', ['Ask for the email on the order.', `Look up their charges in ${chip(brand('Stripe'), 'Stripe')}`, 'If one is a duplicate, tell them what happened.', `Pass the refund to ${chip(icon('users'), 'Billing')}`]],
  ['bag', 'Returns', ['Ask what they want to send back.', `Read the ${chip(icon('file'), 'Returns policy')}`, "If it's within 30 days, send the return steps.", `If it isn't, pass it to ${chip(icon('users'), 'Support')}`]],
  ['tag', 'Wholesale', ['Ask how many cups they serve a day.', `Read the ${chip(icon('file'), 'Wholesale terms')}`, 'Ask when they would like to start.', `Pass the lead to ${chip(icon('users'), 'Sales')}`]],
];
const procedures = `<div class="recipes" data-turns="5000"><div class="recipe-tabs">${PROCEDURES.map(([name, title], i) => `<div class="${i ? '' : 'on'}" data-turn><button type="button" aria-expanded="${!i}">${icon(name)}${title}</button></div>`).join('')}</div><div class="recipe">${PROCEDURES.map(([, , list], i) => `<div class="${i ? '' : 'on'}" data-panel>${steps(list)}</div>`).join('')}</div></div>`;

const DOTS = [...Array(24).fill(''), ...Array(3).fill('fine'), 'wrong'];
const replay = `<div class="replay"><p class="dots28">${DOTS.map((tone, i) => `<i class="${tone}" style="--n:${i}"></i>`).join('')}</p><p class="key"><span><i></i>24 same as your team</span><span><i class="fine"></i>3 different, still right</span><span><i class="wrong"></i>1 to fix</span></p></div>`;

const LARGE = [
  { name: 'Fact check', href: '/features/fact-check/', text: 'matches every chat and email reply to your content before it goes out.', show: `<div class="talk2">${q('Do you ship to Canada?')}${a('Yes. Canada Standard is <mark>$14</mark> and takes <mark>5 to 10 business days</mark>.')}</div>${mini('shield', 'Fact check', [found('Ships to Canada', 'Shipping page'), found('Canada Standard is $14', 'Shipping page'), found('5 to 10 business days', 'Shipping page')].join(''), note('Passed', 'good'))}` },
  { name: 'Procedures', href: '/features/procedures/', state: 'beta', text: 'are steps you write in plain words. Magpie follows them in order.', show: procedures },
  { name: 'Voice agent', href: '/voice/', state: 'beta', text: 'answers your phone, takes messages and passes callers to a person.', show: callCard() },
  { name: 'Shared inbox', href: '/inbox/', text: 'puts chat, email, social messages and calls in one list for your team and Magpie.', show: inboxList, flush: true },
  { name: 'Ask AI', href: '/product/#setup', state: 'beta', text: 'drafts changes to your agent. Say what should be different in your own words.', show: `<div class="talk2">${q("Keep replies shorter, and don't promise delivery dates.")}${a("I'd change two things. Keep the ones you want, and nothing goes live until you publish.")}</div>${mini('pen', 'Suggested changes', [row(icon('chat'), 'Tone: shorter replies', note('Edit')), row(icon('shield'), 'Never promise a delivery date', note('New', 'good'))].join('') + '<p class="pair2"><span>Keep both</span><span>Drop</span></p>')}` },
  { name: 'Connected apps', href: '/integrations/', state: 'beta', text: "let Magpie check a customer's own records. It can read them, and it can't change them.", show: `<div class="talk2">${q('Was I charged twice?')}</div>${mini('card', 'Charges for this customer', [row(brand('Stripe'), 'Nov 9, 10:02', '<b>$34.00</b>' + note('Paid')), row(brand('Stripe'), 'Nov 9, 10:02', '<b>$34.00</b>' + note('Duplicate', 'warn')), row(brand('Stripe'), 'Oct 28, 08:15', '<b>$52.50</b>' + note('Paid'))].join(''), note('Read only'))}` },
  { name: 'Answers', href: '/features/knowledge/', state: 'beta', text: 'shows what customers ask most, and asks you when two pages disagree.', show: mini('search', 'How long do I have to return an order?', `<p class="mini-text">Your pages say two different things. Which one is right?</p><p class="pick"><span class="on">${icon('globe')}<b>30 days</b><small>Returns page</small></span><span>${icon('file')}<b>14 days</b><small>Old policy.pdf</small></span></p>`, note('Asked 31 times')) + mini('check', 'Saved', '<p class="mini-text">Magpie now says 30 days in every channel.</p>') },
  { name: 'Past conversations', href: '/features/tests-and-traces/', state: 'beta', text: "are a safe test. Magpie answers them again, and you compare it with your team's replies.", show: replay },
];
const largeCard = item => `<article class="feature${item.flush ? ' flush' : ''}"><h3><a href="${item.href}"><b>${item.name}</b> ${item.text}</a>${stateTag(item.state)}</h3><div class="feature-show">${item.show}</div></article>`;

const CHANNEL_LOGOS = ['WhatsApp', 'Instagram', 'Messenger', 'Email', 'Chat', 'Telegram', 'LINE', 'TikTok', 'X', 'SMS'];
const SMALL = [
  { name: 'Channels', href: '/channels/', text: 'bring ten ways to write to you into one place.', show: `<p class="logos10">${CHANNEL_LOGOS.map(name => `<span>${brand(name)}</span>`).join('')}</p>` },
  { name: 'Content', href: '/features/knowledge/', text: 'comes from your website, help articles and files.', show: row(icon('globe'), 'tidewellcoffee.com', note('Read daily')) + row(icon('file'), 'wholesale-terms.pdf', note('Ready')) },
  { name: 'Draft and Auto', href: '/features/draft-and-auto/', text: 'let you choose who presses Send, for each channel.', show: `<p class="switch3"><span>Off</span><span class="on">Draft</span><span>Auto</span></p>${row(icon('hand'), 'A person sends every reply')}` },
  { name: 'Help center', href: '/help-center/', text: 'puts your articles on your own web address.', show: `<p class="searchbox">${icon('search')}Two charges</p>${row(icon('book'), 'Why do I see two charges?', note('Billing'))}` },
  { name: 'Automations', href: '/features/automations/', text: 'sort new messages and send them to the right team.', show: row(icon('chat'), 'Message says “refund”') + row(icon('arrow'), 'Assign to Billing', note('Rule on', 'good')) },
  { name: 'Contacts', href: '/features/contacts/', text: 'keep every past conversation next to the customer.', show: row(portrait(1130626), '<b>Maya Chen</b>', note('4 orders')) + row(icon('clock'), 'Asked about delivery', note('Sep 30')) },
  { name: 'Reports', href: '/features/reports/', text: 'show reply times, busy hours and what Magpie solved.', show: `<p class="columns wide">${[38, 52, 46, 70, 64, 88, 76, 58, 82, 94, 71, 49].map(share => `<i style="height:${share}%"></i>`).join('')}</p>` },
  { name: 'Surveys', href: '/features/surveys/', text: 'ask customers how it went when a chat ends.', show: `<p class="stars">${icon('star').repeat(5)}</p>${row(portrait(91227), '“Quick and clear, thank you.”')}` },
  { name: 'Campaigns', href: '/features/campaigns/', text: 'start the conversation, on your website or by text.', show: row(icon('megaphone'), 'Visitors on the pricing page') + `<p class="a">Any questions about the plans?</p>` },
  { name: 'Spending limit', href: '/features/draft-and-auto/', text: 'keeps AI costs under the number you set.', show: `<p class="meter"><i style="width:38%"></i></p>${row(icon('dollar'), '$19 of $50 this month')}` },
  { name: 'AI app access', href: '/features/mcp/', state: 'beta', text: 'lets Claude or another AI app suggest changes to your agent.', show: row(icon('code'), 'Claude on my laptop', note('Connected', 'good')) + row(icon('eye'), 'You review before it goes live') },
  { name: 'Privacy', href: '/security/', text: 'checks who is asking, and hides card numbers from the AI.', show: row(icon('lock'), 'My card is <b>•••• 4242</b>', note('Hidden', 'good')) + row(icon('user'), 'Email confirmed with a code') },
];
const smallCard = item => `<article class="feature little"><h3><a href="${item.href}"><b>${item.name}</b> ${item.text}</a>${stateTag(item.state)}</h3><div class="feature-show">${item.show}</div></article>`;

export const features = `<section class="row" id="features"><div class="frame"><div class="head"><h2>Everything you get with MagpieReply</h2><p class="sub">Your agents, your team's inbox and the tools to improve both, in one app.</p></div><div class="features">${LARGE.map(largeCard).join('')}</div><div class="features three-up">${SMALL.map(smallCard).join('')}</div><p class="small" style="margin-top:20px">The conversations and records on this page are examples.</p></div></section>`;
