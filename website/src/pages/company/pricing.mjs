import { LINKS } from '../../layout.mjs';
import { compare, cta, faq, hero, pair, section, split, stage, stateTag } from '../../sections.mjs';
import * as V from '../../visuals.mjs';
import { billing } from './_visuals.mjs';

const EARLY = stateTag('beta');
const COMING = stateTag('soon');

// One plan card. price is a string, or { monthly, yearly } for the period switch.
function plan({ kind, name, text, price, per, items, button, hot = false }) {
  const amount = typeof price === 'string'
    ? `<b>${price}</b>${per ? `<small>${per}</small>` : ''}`
    : `<b data-monthly="${price.monthly}" data-yearly="${price.yearly}">${price.monthly}</b><small data-monthly="a month" data-yearly="a month, billed yearly">a month</small>`;
  const list = items.map(item => (item.startsWith('!') ? `<li class="no">${item.slice(1)}</li>` : `<li>${item.replace(' (coming)', '<em>Coming</em>')}</li>`)).join('');
  const [label, href, style] = button;
  return `<div class="plan${hot ? ' hot' : ''}">${hot ? '<span class="flag">Most teams</span>' : ''}<span class="kind">${kind}</span><h3>${name}</h3><p>${text}</p><div class="amt">${amount}</div><ul>${list}</ul><a class="btn btn-${style}" href="${href}">${label}</a></div>`;
}

const plans = [
  plan({
    kind: 'Open source',
    name: 'Self-hosted',
    text: 'Run the open source inbox on your own servers.',
    price: '$0',
    per: 'forever',
    items: ['The inbox', 'All channels', 'Help center', 'Automations and reports', 'API and webhooks', 'MIT license', 'Community support', '!No AI agent'],
    button: ['Self-host', '/open-source/', 'line'],
  }),
  plan({
    kind: 'Cloud',
    name: 'Starter',
    text: 'For small teams that want Magpie to take the first reply.',
    price: { monthly: '$49', yearly: '$44' },
    items: ['3 seats', '300 AI conversations a month', 'The full inbox, hosted for you', 'Answers from your knowledge, with sources', 'Draft and Auto modes', 'Handoff notes', 'Email support'],
    button: ['Get started', LINKS.SIGNUP, 'line'],
  }),
  plan({
    kind: 'Cloud',
    name: 'Growth',
    text: 'For teams that want Magpie to look things up and take action.',
    price: { monthly: '$149', yearly: '$134' },
    items: ['10 seats', '1,000 AI conversations a month', 'Everything in Starter', 'Read-only lookups in your apps', 'Actions with approvals (coming)', 'Playbooks (coming)', 'Replay tests before going live', 'Copilot for staff (coming)', 'Spending caps and kill switches'],
    button: ['Get started', LINKS.SIGNUP, 'dark'],
    hot: true,
  }),
  plan({
    kind: 'Cloud',
    name: 'Scale',
    text: 'For larger teams with their own tools and higher volume.',
    price: 'Custom',
    items: ['Custom seats and AI volume', 'Everything in Growth', 'Investigate for hard tickets (coming)', 'Custom tools from your own API (coming)', 'Watch and Monitors (coming)', 'Onboarding help', 'Voice (coming)'],
    button: ['Talk to us', 'mailto:hello@magpiereply.com?subject=Scale%20plan', 'line'],
  }),
].join('');

const periodSwitch = '<div style="display:flex;justify-content:center"><div class="toggle" data-period-switch role="group" aria-label="Billing period"><button type="button" data-period="monthly" aria-pressed="true">Monthly</button><button type="button" data-period="yearly" aria-pressed="false">Yearly <small>save 10%</small></button></div></div>';

const fine = `<div class="fine">
  <p data-period-note="monthly">Prices are per month, billed monthly. Early access prices.</p>
  <p data-period-note="yearly" hidden>Prices are per month, billed once a year. Early access prices.</p>
  <p>Extras: extra seats are $15 a seat a month. Extra AI conversations are $0.10 each.</p>
  <p>An AI conversation is one where Magpie sends at least one reply, counted once however many messages it has. Conversations your team handles alone are free and unlimited on every plan.</p>
</div>`;

const row = (feature, ...cells) => [feature, ...cells];
const YES = '✓';
const NO = '–';

export default {
  path: '/pricing/',
  title: 'Pricing',
  description: 'MagpieReply pricing: a free self-hosted inbox, and cloud plans with an AI agent from $49 a month.',
  sections: [
    hero({
      layout: 'center',
      crumbs: [['Home', '/'], ['Pricing']],
      eyebrow: 'Pricing',
      title: 'Pay for the inbox once, and <em>Magpie as it works.</em>',
      lead: 'Every plan includes the full inbox for every channel. Paid plans add Magpie, with a set number of AI conversations each month.',
      ctas: [],
    }),
    section({ id: 'plans', tight: true, inner: `${periodSwitch}<div class="plans rv">${plans}</div>${fine}` }),
    split({
      eyebrow: 'AI conversations',
      title: 'See what you have used, <em>any day</em>',
      lead: 'Settings, Billing shows your plan, your seats and the AI conversations Magpie has used this billing period.',
      ticks: [
        '<b>Counted once.</b> A conversation where Magpie sends at least one reply counts once, however many messages go back and forth.',
        '<b>Your team is free.</b> Conversations your team handles alone are unlimited on every plan.',
        '<b>Over your amount?</b> Magpie keeps working, at $0.10 for each extra conversation.',
        '<b>Prefer a hard limit?</b> Set a spending cap. Once you reach it, Magpie hands new conversations to your team.',
      ],
      visual: stage({ variant: 'warm', content: pair(billing(), V.modes({ active: 'auto' })) }),
    }),
    split({
      flip: true,
      eyebrow: 'Usage and Traces',
      title: 'Know what Magpie did <em>for the money</em>',
      lead: 'Usage shows the conversations Magpie solved alone and the ones it handed off. Open any reply in Traces to see every step, how long it took and what it cost.',
      ticks: [
        '<b>Outcomes for every draft:</b> sent as written, edited, or discarded',
        '<b>Spending caps and kill switches</b> on Growth and Scale',
        '<b>Replay tests</b> show how Magpie would have answered before it goes live',
      ],
      link: ['Tests and Traces', '/features/tests-and-traces/'],
      visual: stage({ variant: 'ink', content: pair(V.usage(), V.trace()) }),
    }),
    compare({
      id: 'compare',
      eyebrow: 'Compare plans',
      title: 'What each plan <em>includes</em>',
      lead: 'Magpie is in early access. Features marked Coming are on the way and turn on for your plan when they ship.',
      head: ['Feature', 'Self-hosted', 'Starter', 'Growth', 'Scale'],
      us: 3,
      rows: [
        { group: 'Inbox' },
        row('Seats', 'Unlimited', '3', '10', 'Custom'),
        row('Every channel in one inbox', YES, YES, YES, YES),
        row('Help center', YES, YES, YES, YES),
        row('Automations and macros', YES, YES, YES, YES),
        row('Reports', YES, YES, YES, YES),
        row('API and webhooks', YES, YES, YES, YES),
        row('Hosted for you', NO, YES, YES, YES),
        { group: 'Magpie' },
        row('AI conversations a month', NO, '300', '1,000', 'Custom'),
        row('Answers from your knowledge, with sources', NO, EARLY, EARLY, EARLY),
        row('Draft and Auto modes', NO, EARLY, EARLY, EARLY),
        row('Handoff notes for your team', NO, EARLY, EARLY, EARLY),
        row('Copilot for staff', NO, NO, COMING, COMING),
        row('Investigate for hard tickets', NO, NO, NO, COMING),
        row('Voice', NO, NO, NO, COMING),
        { group: 'Apps and actions' },
        row('Read-only lookups in your apps', NO, NO, EARLY, EARLY),
        row('Actions with approvals', NO, NO, COMING, COMING),
        row('Playbooks', NO, NO, COMING, COMING),
        row('Custom tools from your own API', NO, NO, NO, COMING),
        { group: 'Quality and safety' },
        row('Replay tests before going live', NO, NO, EARLY, EARLY),
        row('Spending caps', NO, NO, EARLY, EARLY),
        row('Kill switches', NO, NO, EARLY, EARLY),
        row('Watch and Monitors', NO, NO, NO, COMING),
        { group: 'Support' },
        row('Community support on GitHub', YES, YES, YES, YES),
        row('Email support', NO, YES, YES, YES),
        row('Onboarding help', NO, NO, NO, YES),
      ],
    }),
    faq({
      title: 'Pricing questions',
      items: [
        ['What counts as an AI conversation?', 'A conversation where Magpie sends at least one reply. It counts once, however many messages go back and forth. Conversations your team handles alone are free and unlimited on every plan.'],
        ['What happens if we go over our AI conversations?', 'Magpie keeps working. Each extra conversation costs $0.10. If you prefer a hard limit, set a spending cap. Once you reach it, Magpie hands new conversations to your team.'],
        ['Can we try it first?', `Yes. <a href="${LINKS.SIGNUP}">Sign up</a> and start with your own inbox. Magpie is free while we're in early access, and we'll tell you before anything is charged.`],
        ['Can we self-host and add Magpie?', 'Magpie runs on MagpieReply Cloud today. If you self-host the inbox and want Magpie too, <a href="mailto:hello@magpiereply.com?subject=Self-hosted%20Magpie">talk to us</a>.'],
        ['Can we cancel any time?', 'Monthly plans can be canceled any time. Yearly plans run to the end of the term.'],
        ['Which AI model does Magpie use?', 'Claude, by Anthropic.'],
        ['Do extra seats cost more?', 'Yes. Extra seats are $15 a seat a month on Starter and Growth.'],
      ],
    }),
    cta({
      title: "Start with the inbox. Add Magpie <em>when you're ready.</em>",
      lead: 'Conversations your team handles alone are free and unlimited on every plan.',
      ctas: [['Get started', LINKS.SIGNUP, 'light'], ['Compare plans', '#compare', 'ghost']],
    }),
  ],
};
