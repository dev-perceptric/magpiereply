// Two parts of the homepage: the agents a team can have, and the four steps from a first draft to better answers.
// Each step has the color its menu group has in the app (aiAgent/DESIGN.md): Train, Test, Deploy and Analyze.
import { brand, figure, icon, mark } from '../kit.mjs';
import { LINKS } from '../layout.mjs';
import { stateTag } from '../sections.mjs';

/* ---------- small cards that show one setting or result each ---------- */
export const mini = (iconName, title, body, right = '') => `<div class="mini"><p class="mini-top">${icon(iconName)}<b>${title}</b>${right}</p>${body}</div>`;
export const row = (picture, text, right = '') => `<p class="mini-row">${picture}<span>${text}</span>${right}</p>`;
export const note = (text, tone = '') => `<small class="note${tone ? ` ${tone}` : ''}">${text}</small>`;
export const steps = list => `<ol class="mini-steps">${list.map(text => `<li>${text}</li>`).join('')}</ol>`;
export const chip = (picture, text) => `<span class="use">${picture}${text}</span>`;
export const portrait = id => `<img class="face" src="/assets/faces/${id}.webp" alt="" width="160" height="160">`;
const text = words => `<p class="mini-text">${words}</p>`;
const toggle = isOn => `<i class="sw${isOn ? ' on' : ''}"></i>`;

/* ---------- the agents ---------- */
const AGENTS = [
  { name: 'Support agent', tone: 'green', figure: 'parcel', href: '/use-cases/support/', text: 'Answers order, billing and account questions on chat, email, WhatsApp and more.', question: 'Can I change my delivery day?', answer: 'Yes. Go to Account, Deliveries and pick a new day.' },
  { name: 'Sales agent', tone: 'amber', figure: 'till', href: '/use-cases/sales/', text: 'Answers product and price questions, then passes people who are ready to buy to your team.', question: 'Do you have a good decaf?', answer: "Yes, try Night Shift. It's $18 a bag." },
  { name: 'Onboarding agent', tone: 'violet', figure: 'signpost', href: '/use-cases/customer-success/', text: 'Walks new customers through setup, using the steps in your own help articles.', question: 'How do I add a teammate?', answer: 'Open Settings, choose Team, then press Invite.' },
  { name: 'Voice agent', tone: 'indigo', figure: 'handset', href: '/voice/', state: 'beta', text: 'Answers your phone, takes messages and passes callers to the right person.', question: 'Are you open on Sunday?', answer: 'Yes, from 10 to 4. Would you like directions?' },
];
const agentCard = (agent, i) => `<a class="job ${agent.tone}${i ? '' : ' on'}" href="${agent.href}"><div class="booth" aria-hidden="true">${figure(agent.figure)}<p class="q">${agent.question}</p><p class="a">${agent.answer}</p></div><h3><span class="link">${agent.name}</span>${stateTag(agent.state)}</h3><p class="sub">${agent.text}</p></a>`;

export const agents = `<section class="row" id="jobs"><div class="frame"><div class="head"><h2>AI agents for sales, support and phone calls</h2><p class="sub">They share the answers you've saved, and they work with your team in one inbox.</p></div><div class="jobs">${AGENTS.map(agentCard).join('')}</div></div></section>`;

/* ---------- the four steps ---------- */
const STEPS = [
  {
    name: 'Build it', tone: 'green',
    text: "Add your website, help articles and files. Magpie reads them, drafts its own setup and asks you about anything it can't find. You won't need to write code.",
    left: [
      mini('book', 'Content', [row(icon('globe'), 'tidewellcoffee.com', note('Read daily')), row(icon('book'), 'Help center', note('45 articles')), row(icon('file'), 'returns-policy.pdf', note('Ready'))].join('')),
      mini('list', 'Procedure', steps(['Ask for the email on the order.', `Look up the charges in ${chip(brand('Stripe'), 'Stripe')}`, `If one is a duplicate, pass it to ${chip(icon('users'), 'Billing')}`])),
    ],
    right: [
      mini('chat', 'Tone', text('Friendly and short. Use first names, and skip the technical words.')),
      mini('shield', 'Policies', text('Never promise a refund. Never guess a delivery date.')),
      mini('plug', 'Apps', [row(brand('Stripe'), 'Find charges', toggle(true)), row(brand('Linear'), 'Check known bugs', toggle(true)), row(brand('Slack'), 'Reply from Slack', toggle(true))].join('')),
    ],
  },
  {
    name: 'Test it', tone: 'amber',
    text: "Ask it your customers' questions, or have it answer past conversations again. You see how it does before any customer talks to it.",
    left: [
      mini('flask', 'Playground', `<p class="q">Can I return a bag I opened?</p><p class="a">Yes, within 30 days of delivery. The returns page has the steps.</p>${row(icon('file'), 'Returns policy', note('Source', 'good'))}`),
      mini('check', 'Test questions', [row(icon('check'), 'Do you ship to Canada?', note('Passed', 'good')), row(icon('check'), 'How do I pause my plan?', note('Passed', 'good')), row(icon('x'), 'Do you sell gift cards?', note('Look again', 'warn'))].join('')),
    ],
    right: [
      mini('undo', 'Past conversations', `<p class="big">27 of 28</p>${text("answers were as good as your team's.")}<p class="meter"><i style="width:86%"></i><i style="width:10%"></i></p>`),
      mini('call', 'Test call', `${text('Call your voice agent and hear how it sounds before you publish.')}<p class="play">${icon('mic')}Start test call</p>`, note('Early access')),
    ],
  },
  {
    name: 'Turn it on', tone: 'indigo',
    text: 'Choose where it answers. At first, your team approves each reply. Once Magpie passes its test on past conversations, you can let it send replies on its own.',
    left: [
      mini('inbox', 'Channels', [row(brand('Chat'), 'Website chat', note('Auto', 'good')), row(brand('WhatsApp'), 'WhatsApp', note('Auto', 'good')), row(brand('Email'), 'Email', note('Draft')), row(brand('Instagram'), 'Instagram', note('Off'))].join('')),
      mini('hand', 'Handoffs', [row(portrait(3785079), 'Asks for a person', note('Support')), row(portrait(415829), 'Refund or invoice', note('Billing')), row(portrait(1181686), 'Large order', note('Sales'))].join('')),
    ],
    right: [
      mini('pen', 'Reply to approve', `<p class="a">Yes, we ship to Canada. It's $14 and takes 5 to 10 business days.</p><p class="pair2"><span>Send</span><span>Edit</span></p>`),
      mini('dollar', 'Monthly spending limit', `<p class="big">$50</p>${text('Magpie stops here until you raise it.')}<p class="meter"><i style="width:38%"></i></p>`),
    ],
  },
  {
    name: 'Make it better', tone: 'violet',
    text: "See which questions it couldn't answer. Add the answer once, and Magpie uses it the next time someone asks.",
    left: [
      mini('search', 'Missing answers', [row(icon('chat'), 'Mexico shipping', note('Asked 9 times')), row(icon('chat'), 'Organic decaf', note('Asked 6 times')), row(icon('chat'), 'Gift orders', note('Asked 4 times'))].join('')),
      mini('pen', 'Your answer', `${text('Yes. Shipping to Mexico is $18 and takes 7 to 12 business days.')}<p class="pair2"><span>Save answer</span></p>`),
    ],
    right: [
      mini('chart', 'Solved by Magpie', `<p class="big">61%</p><p class="columns">${[34, 41, 45, 52, 56, 61].map(share => `<i style="height:${share}%"></i>`).join('')}</p>`, note('6 weeks')),
      mini('eye', 'Why it said that', [row(icon('book'), 'Read 2 articles'), row(brand('Stripe'), 'Checked 2 charges'), row(icon('shield'), '3 of 3 facts found')].join('')),
    ],
  },
];
const stepButton = (step, i) => `<li class="${step.tone}${i ? '' : ' on'}" data-turn><h3><button type="button" aria-expanded="${!i}"><span>${i + 1}</span>${step.name}</button></h3><div><p>${step.text}</p></div></li>`;
const stepPanel = (step, i) => `<div class="mosaic ${step.tone}${i ? '' : ' on'}" data-panel><span class="rings">${mark('currentColor')}</span><div>${step.left.join('')}</div><div>${step.right.join('')}</div></div>`;

export const lifecycle = `<section class="row" id="steps"><div class="frame"><div class="life" data-turns="7000"><div class="life-copy"><h2>Set up your agent in four steps</h2><ol>${STEPS.map(stepButton).join('')}</ol><a class="btn" href="${LINKS.SIGNUP}">Get started</a></div><div class="life-show" aria-hidden="true">${STEPS.map(stepPanel).join('')}</div></div></div></section>`;
