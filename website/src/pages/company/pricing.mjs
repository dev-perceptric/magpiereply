import { esc, icon } from '../../kit.mjs';
import { LINKS } from '../../layout.mjs';
import { compare, cta, faq, hero, pair, section, split, stage, stateTag } from '../../sections.mjs';
import * as V from '../../visuals.mjs';
import { billing, scrollable } from './_visuals.mjs';

const COMING = stateTag('soon');

// One line in a plan card. `sub` is the smaller line under it, and `note` opens from the "i" button.
function planItem({ text, sub = '', note = '' }) {
  const small = sub && `<small>${sub}</small>`;
  const hint = note && `<button class="hint" type="button" aria-label="${esc(note)}">i<span aria-hidden="true">${esc(note)}</span></button>`;
  return `<li>${icon('check')}<span>${text}${small}</span>${hint}</li>`;
}

// Every plan has all of these. Only the credits and the uses of Magpie's help for staff differ.
const inEveryPlan = [
  { text: 'Unlimited teammates' },
  { text: 'AI agent for chat, email and messaging', note: "Magpie answers your customers in the channels you choose, and hands over to your team when someone needs a person." },
  { text: 'Voice agent that answers your phone', note: 'It answers questions, takes messages and puts callers through to the right person. It speaks about 40 languages, and each minute uses one credit.' },
  { text: 'One inbox for all 11 channels', note: 'Website chat, email, WhatsApp, Instagram, Messenger, Telegram, LINE, SMS, TikTok, X and an API channel.' },
  { text: 'Learns from your website, help articles and files', note: 'Add up to 5 websites of 50 pages each and up to 50 files. Magpie reads your websites again every day, so its answers stay up to date.' },
  { text: 'A fact check on every reply', note: "Each reply is checked against your content before it goes out. Any claim Magpie can't find in a source is flagged." },
  { text: 'You approve replies until you turn on Auto', note: 'In Draft mode, your team sends, edits or discards each reply. Auto opens once Magpie passes a test on your past conversations.' },
  { text: 'Customer lookups, e.g. recent Stripe charges', note: 'Magpie can look things up in Stripe, Linear, Cal.com and your own API, and only for the customer it is talking to.' },
  { text: 'Procedures, e.g. how to handle a return', note: 'Write the steps in plain words, and Magpie follows them in order.' },
  { text: 'Handoffs with a note for your team', note: 'The note says what the customer needs and what Magpie already checked, so nobody has to ask twice.' },
  { text: 'Help center on your own domain', note: 'Publish articles in more than one language. Your customers can search them, and Magpie answers from them.' },
  { text: 'Replay tests and traces', note: 'See how Magpie would have answered past conversations, and open any reply to see each step behind it.' },
  { text: 'Automations, macros and reports' },
  { text: 'API, webhooks and MCP', note: 'MCP is a standard way to connect AI apps. With it, you can suggest changes to Magpie from Claude or another AI app.' },
  { text: 'Email support' },
];

// One plan card. Plans differ only by how much Magpie does; price, billed and each (the price of one credit) are { monthly, yearly } for the period switch.
function plan({ name, text, price, billed, credits, aDay, each, trial, hot = false }) {
  const swap = (tag, { monthly, yearly }) => `<${tag} data-monthly="${monthly}" data-yearly="${yearly}">${monthly}</${tag}>`;
  const amount = [
    { text: `<b>${credits} credits a month</b>`, sub: `About ${aDay} a day, at about ${swap('span', each)} each`, note: 'One credit is one AI conversation or one minute on the phone. A conversation covers everything Magpie answers there for 7 days.' },
    { text: `<b>${credits} uses of Magpie's help for staff</b>`, sub: 'Every month, on top of your credits', note: 'Your team can ask Magpie a question or use its buttons in the reply box. Each one is one use, and it takes no credits.' },
    { text: 'Extra credits when you want them', sub: '100 for $20, and they carry over' },
  ];
  return `<div class="plan${hot ? ' hot' : ''} rv">
    ${hot ? '<span class="state">A good fit for most</span>' : ''}<h3>${name}</h3><p>${text}</p>
    <div class="amt">${swap('b', price)}<small>a month</small></div>
    ${swap('small', billed)}
    <a class="btn" href="${LINKS.SIGNUP}">Start 14-day free trial</a><small class="terms">${trial}</small>
    <ul>${amount.map(planItem).join('')}</ul>
    <h4>In every plan</h4><ul class="shared">${inEveryPlan.map(planItem).join('')}</ul><p class="same">Every feature listed under Starter</p>
  </div>`;
}

const plans = [
  plan({
    name: 'Starter',
    text: 'For small teams that want help with everyday questions.',
    price: { monthly: '$49', yearly: '$44' },
    billed: { monthly: 'Or $44 a month, billed yearly', yearly: '$528 billed once a year, so you save $60' },
    credits: '300',
    aDay: '10',
    each: { monthly: '$0.16', yearly: '$0.15' },
    trial: 'No card needed. Your trial has 300 credits.',
  }),
  plan({
    name: 'Growth',
    text: 'For growing teams that hear from customers all day long.',
    price: { monthly: '$149', yearly: '$134' },
    billed: { monthly: 'Or $134 a month, billed yearly', yearly: '$1,608 billed once a year, so you save $180' },
    credits: '1,000',
    aDay: '33',
    each: { monthly: '$0.15', yearly: '$0.13' },
    trial: 'No card needed. You try Starter, then move up.',
    hot: true,
  }),
  plan({
    name: 'Business',
    text: 'For busy teams with plenty of chats and calls to answer.',
    price: { monthly: '$399', yearly: '$359' },
    billed: { monthly: 'Or $359 a month, billed yearly', yearly: '$4,308 billed once a year, so you save $480' },
    credits: '3,000',
    aDay: '100',
    each: { monthly: '$0.13', yearly: '$0.12' },
    trial: 'No card needed. You try Starter, then move up.',
  }),
].join('');

const periodSwitch = '<div class="toggle" data-period-switch role="group" aria-label="Billing period"><button type="button" data-period="monthly" aria-pressed="true">Monthly</button><button type="button" data-period="yearly" aria-pressed="false">Yearly <small>save 10%</small></button></div>';

const fine = `<div class="fine small">
  <p><b>1 credit is 1 AI conversation or 1 minute on the phone.</b> An AI conversation covers everything Magpie answers there for 7 days. Conversations your team answers are free and unlimited.</p>
  <p>Need more one month? 100 extra credits are $20, and they carry over until you use them. You buy them yourself, so nothing is added on its own.</p>
  <p data-period-note="monthly">Prices are per month, billed monthly.</p>
  <p data-period-note="yearly" hidden>Billed once a year: $528 for Starter, $1,608 for Growth or $4,308 for Business.</p>
  <p>Need more than 3,000 credits every month? <a class="accent" href="mailto:hello@magpiereply.com?subject=More%20credits">Talk to us</a>.</p>
</div>`;

const row = (feature, ...cells) => [feature, ...cells];
const YES = '✓';
const inEvery = (feature, value) => row(feature, value, value, value);

export default {
  path: '/pricing/',
  title: 'Pricing',
  description: 'One price a month from $49. Every plan has an AI agent for chat, email and phone calls, unlimited teammates and every feature.',
  sections: [
    hero({
      layout: 'center',
      title: 'One price a month. <em>Everything included.</em>',
      lead: 'Every plan has the AI agent, the voice agent, your whole team and every feature. Pick one by how much you want Magpie to answer.',
      ctas: [],
    }),
    section({ id: 'plans', inner: `${periodSwitch}<div class="plans">${plans}</div>${fine}` }),
    split({
      title: 'Your bill stays the same <em>in a busy month</em>',
      lead: 'Settings, Billing shows your plan and how many credits you\'ve used this month, on chats and on calls. If you run out, your price stays put.',
      ticks: [
        '<b>You hear about it early.</b> Admins get an email at 80% and again at 100%.',
        '<b>Then your team takes over.</b> Magpie hands new conversations to your team. Your voice agent still picks up, and takes a message or puts the caller through.',
        '<b>Nobody gets cut off.</b> Magpie finishes the conversations and calls it already started.',
        '<b>You choose what happens next.</b> Buy 100 credits for $20, move up a plan, or wait for next month.',
      ],
      visual: stage({ tone: 'mint', content: pair(billing(), V.handoffNote()) }),
    }),
    split({
      flip: true,
      title: 'See what Magpie did <em>in every conversation</em>',
      lead: 'Usage shows the conversations Magpie solved alone and the ones it handed off. Open any reply in Traces to see every step behind it.',
      ticks: [
        '<b>Outcomes for every draft:</b> sent as written, edited, or discarded',
        '<b>Replay tests</b> show how Magpie would have answered before it goes live',
        '<b>Kill switches</b> turn Magpie off for one inbox or everywhere',
      ],
      link: ['Tests and Traces', '/features/tests-and-traces/'],
      visual: stage({ tone: 'feathers', content: pair(V.usage(), V.trace()) }),
    }),
    scrollable(compare({
      id: 'compare',
      title: 'What each plan <em>includes</em>',
      lead: 'The features are the same on every plan. Anything marked Coming turns on for everyone when it ships.',
      head: ['Feature', 'Starter', 'Growth', 'Business'],
      us: 2,
      rows: [
        { group: 'What changes with your plan' },
        row('Credits a month, for AI conversations and calls', '300', '1,000', '3,000'),
        row("Magpie's help for staff, uses a month", '300', '1,000', '3,000'),
        inEvery('100 extra credits, when you want them', '$20'),
        { group: 'Inbox' },
        inEvery('Teammates', 'Unlimited'),
        inEvery('Every channel in one inbox', YES),
        inEvery('Help center', YES),
        inEvery('Automations and macros', YES),
        inEvery('Reports', YES),
        inEvery('API and webhooks', YES),
        { group: 'Magpie' },
        inEvery('Answers from your knowledge, with sources', YES),
        inEvery('Draft and Auto modes', YES),
        inEvery('Handoff notes for your team', YES),
        inEvery('Memories about returning customers', YES),
        inEvery('Auto-translate', YES),
        inEvery('Voice agent that answers your phone', YES),
        inEvery('Investigate for hard tickets', COMING),
        { group: 'Apps and actions' },
        inEvery('Read-only lookups in your apps', YES),
        inEvery('Changes in your own tools, after your approval', YES),
        inEvery('Procedures', YES),
        inEvery('Custom tools from your own API', YES),
        { group: 'Quality and safety' },
        inEvery('Replay tests before going live', YES),
        inEvery('Spending caps', YES),
        inEvery('Kill switches', YES),
        inEvery('Labels, priority and topics found by Magpie', YES),
        inEvery('Quality scores for every chat', COMING),
        { group: 'Support' },
        inEvery('Email support', YES),
      ],
    }), 620),
    faq({
      title: 'Pricing questions',
      items: [
        ['What is a credit?', 'One credit is one AI conversation or one minute your voice agent spends on the phone. Chats and calls share the same credits, so you can use them on whichever you need. Calls round up to the next full minute.'],
        ['What counts as an AI conversation?', "A conversation where Magpie sends at least one answer itself. One covers everything Magpie answers in that conversation for 7 days. If the customer comes back after that and Magpie answers again, it's a new one. Conversations your team answers, drafts a teammate sends, and messages where Magpie only hands the customer to a person don't count."],
        ['What happens when we run out of credits?', 'Your price stays the same. Admins get an email at 80% and at 100%. Then Magpie hands new conversations to your team, and your voice agent takes messages or puts callers through. Conversations and calls already under way keep going. Everything turns back on when you buy credits, move up a plan or start a new month.'],
        ['Can we buy more credits?', 'Yes. An admin can buy 100 credits for $20 in Settings, Billing. Your monthly credits are used first, and the extra ones carry over until you need them. We never buy them for you.'],
        ['Do calls cost extra?', 'No. The voice agent is part of every plan, and each minute uses one credit. Test calls are free, and so are calls where nobody speaks. If you bring your own Twilio number, Twilio bills you for that number.'],
        ['Do more teammates cost more?', 'No. Invite as many people as you like, on any plan.'],
        ['How does yearly billing work?', 'You pay once a year and save 10%. Your credits still come back every month. Unused monthly credits don\'t carry over.'],
        ['Can we try it first?', `Yes. <a href="${LINKS.SIGNUP}">Sign up</a> and you get Starter free for 14 days, with 300 credits. You don't need a card, and the trial never turns into a paid plan by itself. If you pick a plan before the 14 days are up, you keep your free days, and your first payment comes when they end.`],
        ['What happens when the trial ends?', "If you haven't picked a plan, your account locks. Messages from your customers still arrive and are saved, but your team can't use the app and Magpie stops answering them. An admin can pick a plan at any time to open the account again."],
        ['Can we cancel any time?', 'Monthly plans can be canceled any time. Yearly plans run to the end of the term.'],
        ['Which AI model does Magpie use?', 'Claude, by Anthropic.'],
      ],
    }),
    cta({
      title: 'Try MagpieReply <em>with your team</em>',
      lead: 'Bring everyone who answers customers. Teammates are unlimited on every plan.',
      ctas: [['Get started', LINKS.SIGNUP], ['Compare plans', '#compare', 'link']],
    }),
  ],
};
