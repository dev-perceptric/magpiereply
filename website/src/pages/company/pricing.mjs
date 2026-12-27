import { LINKS } from '../../layout.mjs';
import { compare, cta, faq, hero, pair, section, split, stage, stateTag } from '../../sections.mjs';
import * as V from '../../visuals.mjs';
import { billing, scrollable } from './_visuals.mjs';

const EARLY = stateTag('beta');
const COMING = stateTag('soon');

// One plan card. Plans differ only by how much Magpie does; price is { monthly, yearly } for the period switch.
function plan({ name, text, price, uses, hot = false }) {
  const items = [`<b>${uses} AI conversations</b> a month`, 'Unlimited teammates', 'Every inbox channel', 'Every Magpie feature', `${uses} uses a month of Magpie's help for staff`];
  const list = items.map(item => `<li><span>${item}</span></li>`).join('');
  return `<div class="plan${hot ? ' hot' : ''} rv">${hot ? '<span class="state">Most teams</span>' : ''}<h3>${name}</h3><p>${text}</p><div class="amt"><b data-monthly="${price.monthly}" data-yearly="${price.yearly}">${price.monthly}</b><small data-monthly="a month" data-yearly="a month, billed yearly">a month</small></div><ul>${list}</ul><a class="btn" href="${LINKS.SIGNUP}">Get started</a></div>`;
}

const plans = [
  plan({ name: 'Starter', text: 'For small teams. Covers about 10 AI conversations a day.', price: { monthly: '$49', yearly: '$44' }, uses: '300' }),
  plan({ name: 'Growth', text: 'For growing teams. Covers about 33 AI conversations a day.', price: { monthly: '$149', yearly: '$134' }, uses: '1,000', hot: true }),
  plan({ name: 'Business', text: 'For busy teams. Covers about 100 AI conversations a day.', price: { monthly: '$399', yearly: '$359' }, uses: '3,000' }),
].join('');

const periodSwitch = '<div class="toggle" data-period-switch role="group" aria-label="Billing period"><button type="button" data-period="monthly" aria-pressed="true">Monthly</button><button type="button" data-period="yearly" aria-pressed="false">Yearly <small>save 10%</small></button></div>';

const fine = `<div class="fine small">
  <p>Need more than 3,000 AI conversations a month? <a class="accent" href="mailto:hello@magpiereply.com?subject=More%20AI%20conversations">Talk to us</a>.</p>
  <p data-period-note="monthly">Prices are per month, billed monthly. Early access prices.</p>
  <p data-period-note="yearly" hidden>Billed once a year: $528 for Starter, $1,608 for Growth or $4,308 for Business. Early access prices.</p>
  <p>An AI conversation is one where Magpie sends at least one answer itself. It counts once and covers everything Magpie answers there for 7 days. Conversations your team answers are free and unlimited.</p>
</div>`;

const row = (feature, ...cells) => [feature, ...cells];
const YES = '✓';
const inEvery = (feature, value) => row(feature, value, value, value);

export default {
  path: '/pricing/',
  title: 'Pricing',
  description: 'One price a month from $49, with no extra charges. Every plan has unlimited teammates, every inbox channel and every Magpie feature.',
  sections: [
    hero({
      layout: 'center',
      title: 'One price a month. <em>No extra charges.</em>',
      lead: 'Every plan includes your whole team, every inbox channel and every Magpie feature. Pick one by how many conversations you want Magpie to answer.',
      ctas: [],
    }),
    section({ id: 'plans', inner: `${periodSwitch}<div class="plans">${plans}</div>${fine}` }),
    split({
      title: 'Your bill stays the same <em>in a busy month</em>',
      lead: 'Settings, Billing shows your plan and how many AI conversations Magpie has used this month. If you reach the limit, your price stays put.',
      ticks: [
        '<b>You hear about it early.</b> Admins get an email at 80% and again at 100%.',
        '<b>Then your team takes over.</b> Magpie hands new conversations to your team, and the inbox keeps working.',
        '<b>Nobody gets cut off.</b> Magpie finishes the conversations it already started answering.',
        '<b>You choose what happens next.</b> Move up a plan any time, or wait for the next month.',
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
      lead: 'The features are the same on every plan. Magpie is in early access, and features marked Coming turn on for everyone when they ship.',
      head: ['Feature', 'Starter', 'Growth', 'Business'],
      us: 2,
      rows: [
        { group: 'What changes with your plan' },
        row('AI conversations a month', '300', '1,000', '3,000'),
        row(`Magpie's help for staff, uses a month ${EARLY}`, '300', '1,000', '3,000'),
        { group: 'Inbox' },
        inEvery('Teammates', 'Unlimited'),
        inEvery('Every channel in one inbox', YES),
        inEvery('Help center', YES),
        inEvery('Automations and macros', YES),
        inEvery('Reports', YES),
        inEvery('API and webhooks', YES),
        { group: 'Magpie' },
        inEvery('Answers from your knowledge, with sources', EARLY),
        inEvery('Draft and Auto modes', EARLY),
        inEvery('Handoff notes for your team', EARLY),
        inEvery('Memories about returning customers', EARLY),
        inEvery('Auto-translate', EARLY),
        inEvery('Voice agent, turned on by request', EARLY),
        inEvery('Investigate for hard tickets', COMING),
        { group: 'Apps and actions' },
        inEvery('Read-only lookups in your apps', EARLY),
        inEvery('Changes in your own tools, after your approval', EARLY),
        inEvery('Procedures', EARLY),
        inEvery('Custom tools from your own API', EARLY),
        { group: 'Quality and safety' },
        inEvery('Replay tests before going live', EARLY),
        inEvery('Spending caps', EARLY),
        inEvery('Kill switches', EARLY),
        inEvery('Labels, priority and topics found by Magpie', EARLY),
        inEvery('Quality scores for every chat', COMING),
        { group: 'Support' },
        inEvery('Email support', YES),
      ],
    }), 620),
    faq({
      title: 'Pricing questions',
      items: [
        ['What counts as an AI conversation?', "A conversation where Magpie sends at least one answer itself. One covers everything Magpie answers in that conversation for 7 days. If the customer comes back after that and Magpie answers again, it's a new one. Conversations your team answers, drafts a teammate sends, and messages where Magpie only hands the customer to a person don't count."],
        ['What happens when we reach our AI conversations?', 'Your price stays the same. Admins get an email at 80% and at 100%. Then Magpie hands new conversations to your team, and the inbox keeps working. A conversation Magpie already started answering keeps going. You can move up a plan any time or wait for the next month.'],
        ['Do more teammates cost more?', 'No. Invite as many people as you like, on any plan.'],
        ['How does yearly billing work?', 'You pay once a year and save 10%. Your AI conversations still come back every month.'],
        ['Can we try it first?', `Yes. <a href="${LINKS.SIGNUP}">Sign up</a> and start with your own inbox. Magpie is free while we're in early access, and we'll tell you before anything is charged.`],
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
