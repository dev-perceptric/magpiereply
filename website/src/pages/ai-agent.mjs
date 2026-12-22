import { LINKS } from '../layout.mjs';
import { bento, cta, faq, hero, links, pair, section, split, stage } from '../sections.mjs';
import * as V from '../visuals.mjs';

const lookupThread = V.app({
  layout: 'two',
  minHeight: 0,
  cols: [V.thread({
    name: 'Maya Chen',
    ch: 'chat',
    badges: [V.pill('Signed in', 'green', 'dot')],
    messages: [
      V.msgIn('I was charged $49 twice this month?', 'Maya Chen · Website chat'),
      V.draft({
        text: "You're right, Maya: $49 was charged twice on November 1. Would you like me to refund the extra charge? It takes 5 to 10 business days to reach your card.",
        sources: [{ app: 'stripe', name: 'Stripe charges' }, { icon: 'book', name: 'Refund timing' }],
      }),
    ],
  })],
});

// The live demo, run by assets/demo.js. Every "Try the demo" link on the site points here (LINKS.DEMO).
const demo = `<section class="demo" id="demo"><div class="wrap"><div class="demo-frame rv">
  <div class="demo-head">
    <div><h2><span class="crumb">Try Magpie yourself</span><span class="tagpill">Live demo</span></h2><p>Pick a chat, or type as the customer. Watch Magpie look things up, write a reply and check it before it goes out.</p></div>
    <div class="demo-ctrls"><span class="lbl">Company</span><div class="seg" id="wsSeg"><button class="on" data-ws="store">Online store</button><button data-ws="saas">Software</button></div><span class="lbl">Mode</span><div class="seg" id="modeSeg"><button class="on" data-mode="draft">Draft</button><button data-mode="auto">Auto</button></div></div>
  </div>
  <div class="app">
    <div class="app-top"><div class="dots"><i></i><i></i><i></i></div><div class="ws"><span class="ws-badge" id="wsBadge">N</span><span id="wsName">Northwind Outfitters</span></div><div class="stat"><span>Solved by Magpie <b id="stSolved">0</b></span><span>Handed off <b id="stHand">0</b></span></div></div>
    <div class="app-body">
      <aside class="list"><div class="list-h"><span class="label">Inbox</span><span class="label" id="openCount"></span></div><div id="convs"></div></aside>
      <div class="thread"><div class="th-h"><span class="who" id="thWho"></span><span class="via" id="thVia"></span><span class="mode" id="thMode">Draft mode</span></div><div class="msgs" id="msgs"></div><div id="draftBox"></div><form class="compose" id="compose"><span class="label">As customer</span><input id="cin" placeholder="Type a question for Magpie..." autocomplete="off" aria-label="Type a question for Magpie"><button>Send</button></form></div>
      <aside class="side"><div class="tabs2"><button class="on" data-p="src">Sources</button><button data-p="trace">Trace</button></div><div class="pane" id="pane"></div></aside>
    </div>
  </div>
  <div class="demo-foot" id="tryRow"></div>
</div></div></section>`;

export default {
  path: '/ai-agent/',
  title: 'Magpie, the AI agent that shows its work',
  description: 'Magpie answers from your help content, looks up the facts in Stripe and Linear, and fact checks every reply before anyone sees it. Draft mode first, Auto when it has earned it.',
  scripts: ['/assets/demo.js'],
  sections: [
    hero({
      layout: 'split',
      crumbs: [['Home', '/'], ['Product'], ['Magpie']],
      eyebrow: 'Magpie AI agent',
      title: 'The AI agent that <em>shows its work.</em>',
      lead: 'Magpie answers from your help content, checks your apps for the facts and runs a fact check on every reply before anyone sees it.',
      note: ['Free trial', 'Draft mode first', 'Every source listed'],
      visual: stage({
        variant: 'blue',
        content: pair(V.widget({ messages: [['in', 'Can I change my billing date?'], ['out', 'Yes, once a month from Settings, Billing. It starts with your next invoice.']], title: 'Ledgerly', sub: 'Magpie answers right away' }), V.factCheck({ claims: [['Once a month from Settings, Billing', true], ['Starts with the next invoice', true]] })),
      }),
    }),
    demo,
    split({
      id: 'knowledge',
      eyebrow: '01 / Knowledge',
      title: "Answers from what you've <em>already written</em>",
      lead: 'Magpie reads your published help center articles, plus any websites and files you add. It keeps up as they change, so its answers match your latest policy.',
      ticks: [
        '<b>Help center articles</b>, read again every 15 minutes',
        '<b>Up to 5 websites</b> of 50 pages each, read again every day',
        '<b>Up to 50 files:</b> PDF, Word, PowerPoint, Excel, HTML, Markdown or text, up to 20 MB',
        '<b>Searches by meaning and keyword</b>, then keeps only the best 4 matches',
      ],
      link: ['How knowledge works', '/features/knowledge/'],
      visual: stage({ variant: 'warm', content: pair(V.knowledge(), V.article()) }),
    }),
    split({
      flip: true,
      id: 'lookups',
      eyebrow: '02 / Lookups',
      title: 'Checks your apps <em>for the facts</em>',
      lead: 'Connect Stripe or Linear in one click. Magpie looks up charges and known bugs, only ever for the customer in the conversation.',
      ticks: [
        '<b>Stripe:</b> recent charges, and any double payments',
        '<b>Linear:</b> whether a reported bug is known or fixed, in plain words',
        "<b>The customer's email is filled in by code</b>, so Magpie can't look up anyone else",
        "<b>Visitors who aren't signed in</b> can prove who they are with a 6-digit email code",
      ],
      link: ['See integrations', '/integrations/'],
      visual: stage({ content: pair(V.stripeCharges({ customer: 'maya@brightline.io', rows: [['in_1QxA', 'Nov 1, 09:00', '$49.00', 'Paid', false], ['in_1QxB', 'Nov 1, 09:00', '$49.00', 'Duplicate', true]] }), lookupThread) }),
    }),
    split({
      id: 'fact-check',
      eyebrow: '03 / Fact check',
      title: 'Every reply is checked <em>before anyone sees it</em>',
      lead: 'A second model reads each reply against the articles and lookups it used. It also watches for customers trying to trick Magpie.',
      ticks: [
        '<b>Sources listed</b> on every reply',
        "<b>Claims it can't find</b> in a source are flagged by name",
        '<b>"Ignore your rules" or "I\'m from IT"</b> gets flagged, and never gets an automatic reply',
        '<b>Card and phone numbers are hidden</b> before the AI reads a message',
      ],
      link: ['How the fact check works', '/features/fact-check/'],
      visual: stage({ variant: 'warm', content: pair(V.factCheck({ claims: [['Canada orders arrive in 5 to 8 days', true], ['Duties are included at checkout', true], ['Free returns on sale items', false]], passed: false }), V.redact()) }),
    }),
    split({
      flip: true,
      id: 'modes',
      eyebrow: '04 / Draft and Auto',
      title: 'Your team sends first. <em>Magpie earns Auto.</em>',
      lead: "In Draft mode, Magpie's reply waits beside the conversation with Send, Edit and Discard. A replay test answers up to 30 past conversations again and grades each one against what your team sent.",
      ticks: [
        '<b>Auto unlocks</b> after a replay test of at least 10 replies, with 90% passing',
        '<b>In Auto, refunds, flagged messages and handoffs</b> still wait for a person',
        '<b>After two answers</b>, a customer who still needs help goes to your team',
        '<b>Off, Draft or Auto</b>, with a monthly spending cap',
      ],
      link: ['Draft and Auto in detail', '/features/draft-and-auto/'],
      visual: stage({ content: pair(V.replay(), V.modes({ active: 'auto' })) }),
    }),
    split({
      id: 'traces',
      eyebrow: '05 / Traces and usage',
      title: 'See every step, and <em>what it cost</em>',
      lead: 'The Traces page shows each turn Magpie took: what it read, what it looked up, what it decided and how long it took. Usage shows this month\'s spend against your limit.',
      ticks: [
        '<b>Outcomes for every draft:</b> sent as written, edited, or discarded',
        '<b>Conversations Magpie solved alone</b>, and the ones it handed off',
        '<b>A monthly spending limit</b> for each team, so there are no surprise bills',
      ],
      link: ['Tests and Traces', '/features/tests-and-traces/'],
      visual: stage({ variant: 'ink', content: pair(V.trace(), V.usage()) }),
    }),
    bento({
      eyebrow: 'Who it is for',
      title: 'Built for the questions your customers <em>ask most</em>',
      cards: [
        { span: 3, title: 'B2B software', text: 'Billing questions and bug reports, answered with the facts from your docs, Stripe and Linear.', href: '/b2b-software/', linkText: 'Magpie for B2B software', visual: stage({ content: V.linearIssue(), pad: 24 }) },
        { span: 3, title: 'Online stores', text: 'Shipping, returns and payment questions, around the clock, from your policies and Stripe.', href: '/online-stores/', linkText: 'Magpie for online stores', visual: stage({ variant: 'warm', content: V.handoffNote(), pad: 24 }) },
      ],
    }),
    section({
      eyebrow: 'Coming next',
      title: 'What Magpie learns <em>next</em>',
      lead: 'These are on the way and turn on for your plan when they ship.',
      inner: `<div class="logo-row" style="justify-content:flex-start">${['Playbooks and actions', 'Copilot for your team', 'Suggested articles', 'Memories', 'Phone calls', 'Shopify and HubSpot lookups'].map(name => `<span class="chip soon">${name}<em>Coming</em></span>`).join('')}</div>`,
    }),
    links({
      title: 'More in <em>MagpieReply</em>',
      items: [
        { href: '/inbox/', icon: 'inbox', title: 'Shared inbox', text: "Every channel in one place, with Magpie's drafts beside each conversation." },
        { href: '/help-center/', icon: 'book', title: 'Help center', text: 'Articles your customers can search, and the first thing Magpie learns from.' },
        { href: '/integrations/', icon: 'plug', title: 'Integrations', text: 'Connect Stripe and Linear in one click. Magpie only reads.' },
      ],
    }),
    faq({
      title: 'Questions about <em>Magpie</em>',
      items: [
        ['What happens if Magpie gets something wrong?', "In Draft mode, a teammate reads every reply before it goes out. The fact check flags any claim it can't find in a source, so your team knows where to look. Auto only unlocks once a replay test shows Magpie answering past conversations the way your team did, at least 9 times in 10."],
        ['What does it cost?', 'Magpie is part of the Starter ($49 a month, 300 AI conversations) and Growth ($149 a month, 1,000 AI conversations) plans. Each team also has a monthly spending limit on AI. See <a href="/pricing/">pricing</a>.'],
        ["Can Magpie see other customers' data?", "No. Lookups use the signed-in customer's email, filled in by code, so Magpie can only look up the person it's talking to. It never looks up anyone else, even for someone claiming to be staff."],
        ['Which apps can Magpie use?', 'Stripe and Linear today, each with one click. HubSpot and Shopify are next. Magpie only reads from your apps.'],
        ['Can I turn Magpie off?', 'Any time. Settings, AI agent has Off, Draft and Auto, and you pick which inboxes Magpie works in.'],
      ],
    }),
    cta({ ctas: [['Get started', LINKS.SIGNUP, 'light'], ['Try the demo', LINKS.DEMO, 'ghost']] }),
  ],
};
