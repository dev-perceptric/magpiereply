import { LINKS } from '../layout.mjs';
import { bento, compare, cta, faq, features, hero, logos, pair, section, split, stage, steps } from '../sections.mjs';
import * as V from '../visuals.mjs';

const CHANNEL_CHIPS = [
  { logo: 'whatsapp', name: 'WhatsApp' },
  { logo: 'instagram', name: 'Instagram' },
  { logo: 'messenger', name: 'Messenger' },
  { logo: 'gmail', name: 'Email' },
  { icon: 'chat', name: 'Website chat' },
  { logo: 'telegram', name: 'Telegram' },
  { logo: 'line', name: 'LINE' },
  { logo: 'tiktok', name: 'TikTok' },
  { logo: 'x', name: 'X' },
  { icon: 'sms', name: 'SMS' },
  { logo: 'stripe', name: 'Stripe' },
  { logo: 'linear', name: 'Linear' },
];

const demo = `<section class="demo" id="demo"><div class="wrap">
  <div class="demo-head">
    <div><span class="eyebrow">Live demo</span><h2>Try Magpie <em>yourself</em></h2><p>Pick a chat, or type as the customer. Watch Magpie look things up, write a reply and check it before it goes out.</p></div>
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
</div></section>`;


const pricingTeaser = `<div class="plans three">
  <div class="plan"><span class="kind">Cloud</span><h3>Starter</h3><p>Every channel and an AI agent for a small team.</p><div class="amt"><b>$49</b><small>a month</small></div><ul><li>3 seats</li><li>300 AI conversations a month</li><li>Every channel in one inbox</li><li>Team approval or full autopilot</li></ul><a class="btn btn-line" href="${LINKS.SIGNUP}">Get started</a></div>
  <div class="plan hot"><span class="flag">Most teams</span><span class="kind">Cloud</span><h3>Growth</h3><p>AI that knows the customer's account.</p><div class="amt"><b>$149</b><small>a month</small></div><ul><li>10 seats</li><li>1,000 AI conversations a month</li><li>Stripe and Linear lookups</li><li>Proven on your past chats first</li></ul><a class="btn btn-dark" href="${LINKS.SIGNUP}">Get started</a></div>
  <div class="plan"><span class="kind">Cloud</span><h3>Scale</h3><p>Higher volume and your own tools.</p><div class="amt"><b>Custom</b></div><ul><li>Custom seats and AI volume</li><li>Everything in Growth</li><li>Onboarding help</li><li>Volume pricing</li></ul><a class="btn btn-line" href="${LINKS.CONTACT}">Talk to us</a></div>
</div><p class="fine">Early access prices. Extra seats are $15 a month and extra AI conversations are $0.10 each. <a class="textlink" href="/pricing/">Compare plans</a></p>`;

export default {
  path: '/',
  title: 'MagpieReply: The AI Helpdesk You Can Trust',
  description: 'MagpieReply answers your customers in seconds on whatever app they use, and only says what your business knows is true. Your team steps in when a person is needed.',
  scripts: ['/assets/demo.js'],
  sections: [
    hero({
      eyebrow: 'AI agent and helpdesk',
      title: 'The AI Helpdesk You Can Trust',
      lead: 'MagpieReply answers your customers in seconds on whatever app they use. Your team steps in only when a person is needed.',
      note: ['Answers in seconds', 'Backed by your records', 'Every channel in one inbox', 'Built on Claude'],
      visual: stage({ variant: 'blue', content: V.inboxWithDraft(), pad: 48 }),
    }),
    logos({ text: 'Every app your customers use, in one inbox', items: CHANNEL_CHIPS }),
    bento({
      eyebrow: 'What other helpdesks miss',
      title: "Fast answers don't matter if they're <em>wrong</em>",
      lead: 'One bad answer about a refund or a price can cost you a customer for good. Magpie only says what your business knows is true, so you can trust it with your customers.',
      ctas: [['Meet Magpie', '/ai-agent/', 'line']],
      cards: [
        { span: 3, title: 'It never makes things up', text: "If Magpie can't back up an answer, a person sees it first.", visual: stage({ content: V.factCheck({ claims: [['Arrives in 4 to 7 business days', true], ['Roasted Monday to Thursday', true], ['Free express shipping', false]], passed: false }), pad: 24 }) },
        { span: 3, title: 'It knows when to step back', text: 'Hard chats go to your team with the full story, so nobody asks the customer twice.', visual: stage({ variant: 'warm', content: V.handoffNote(), pad: 24 }) },
      ],
    }),
    features({
      eyebrow: 'The problem',
      title: "Your support team shouldn't have to grow <em>every time you do</em>",
      lead: 'More customers used to mean more hires. With Magpie taking the first reply, the same team can look after far more customers.',
      cols: 4,
      items: [
        { icon: 'list', title: 'The same questions all day', text: 'Handled by Magpie' },
        { icon: 'inbox', title: 'Messages scattered across apps', text: 'All in one inbox' },
        { icon: 'bolt', title: 'Customers waiting overnight', text: 'Answered in seconds' },
        { icon: 'users', title: 'The conversations that need a person', text: 'Yours again' },
      ],
    }),
    split({
      eyebrow: 'Resolve on its own',
      title: 'Questions answered <em>while you sleep</em>',
      lead: 'Magpie learns your business from the content you already have and answers customers around the clock. When a person should step in, it hands over the chat with everything they need.',
      ticks: [
        '<b>Knows your business.</b> Learns from your help center and website in minutes.',
        '<b>Knows your customer.</b> Checks their account before it answers.',
        '<b>Never makes things up.</b> Says only what your records support.',
        '<b>Knows when to step back.</b> Passes hard chats to your team.',
      ],
      link: ['Meet Magpie', '/ai-agent/'],
      visual: stage({ content: pair(V.linearIssue(), V.stripeCharges()) }),
    }),
    demo,
    split({
      flip: true,
      eyebrow: 'Run the queue',
      title: 'Every customer in <em>one place</em>',
      lead: 'Every app your customers use flows into one inbox your whole team shares. Nothing slips through the cracks.',
      ticks: [
        '<b>Every app, one inbox.</b> Chat, email, WhatsApp, Instagram and more.',
        '<b>The right person, every time.</b> Work goes to whoever should handle it.',
        '<b>The whole story.</b> Every past chat with every customer in one view.',
        "<b>Clear results.</b> See what's working and what Magpie handled.",
      ],
      link: ['See the shared inbox', '/inbox/'],
      visual: stage({
        variant: 'photo',
        photo: 'agent-laptop',
        alt: 'A support agent smiling at her laptop',
        pad: 28,
        center: false,
        content: `<div style="display:flex;align-items:flex-end;min-height:500px"><div style="width:330px;max-width:100%">${V.card({ title: 'All open', iconName: 'inbox', right: '<span class="ui-label">7 open</span>', body: `<div>${V.STORE_ROWS.slice(0, 4).map((row, index) => V.convRow({ ...row, on: index === 2 })).join('')}</div>` })}</div></div>`,
      }),
    }),
    bento({
      eyebrow: "Who it's for",
      title: "Built for businesses that live in their <em>customers' messages</em>",
      cards: [
        { span: 3, title: 'Online stores', text: "Answer shoppers while they're still ready to buy.", href: '/online-stores/', linkText: 'See online stores', visual: stage({ variant: 'warm', content: V.phone({ messages: [['them', 'Can I skip next month\'s delivery?', '9:41'], ['me', 'Yes. Go to Account, Subscriptions and pick Skip next delivery.', '9:41'], ['them', 'Done, thanks!', '9:43']] }), pad: 24 }) },
        { span: 3, title: 'Software companies', text: 'Answer billing and bug questions without pulling in your engineers.', href: '/b2b-software/', linkText: 'See B2B software', visual: stage({ content: pair(V.linearIssue({ id: 'LED-398', title: 'CSV export fails', status: 'Done', planned: 'Fixed Tuesday' }), V.stripeCharges({ customer: 'maya@brightline.io', rows: [['in_1QxA', 'Nov 1, Team plan', '$49.00', 'Paid', false], ['in_1QxB', 'Nov 1, Team plan', '$49.00', 'Duplicate', true], ['in_1Pw9', 'Oct 1, Team plan', '$49.00', 'Paid', false]] })), pad: 24 }) },
      ],
    }),
    steps({
      eyebrow: 'You stay in control',
      title: 'Starts supervised, then <em>earns your trust</em>',
      lead: 'Magpie proves itself on your real conversations before it ever answers alone. You decide what it handles and how much it spends.',
      ctas: [['Get started', LINKS.SIGNUP, 'dark']],
      cols: 2,
      items: [
        { title: 'It learns your business', text: 'From the help content you already have.', visual: V.knowledge() },
        { title: 'It proves itself', text: 'On your real past conversations.', visual: V.replay(), variant: 'warm' },
        { title: 'Your team approves', text: "Every reply, until you're ready.", visual: V.modes({ active: 'draft' }), variant: 'warm' },
        { title: 'It earns autopilot', text: 'Inbox by inbox, with a spending cap you set.', visual: V.modes({ active: 'auto' }) },
      ],
    }),
    features({
      eyebrow: 'All one system',
      title: 'One helpdesk. <em>No add-ons.</em>',
      lead: 'Everything your support team needs, with AI built in and one simple bill. Every plan includes Magpie and every channel.',
      cols: 4,
      items: [
        { icon: 'inbox', title: 'Shared inbox', text: 'One list for the whole team.' },
        { icon: 'chat', title: 'Live chat', text: 'A chat widget in your colors.' },
        { icon: 'book', title: 'Help center', text: 'Articles your customers and Magpie both read.' },
        { icon: 'mail', title: 'Email', text: 'Replies come from your own address.' },
        { icon: 'phone', title: 'WhatsApp and Instagram', text: 'Plus Messenger, Telegram, LINE, TikTok, X and SMS.' },
        { icon: 'bolt', title: 'Automations', text: 'Routing and repeat work without code.' },
        { icon: 'users', title: 'Contacts', text: 'Every customer and company in one place.' },
        { icon: 'chart', title: 'Reports', text: "See what's working and what Magpie handled." },
      ],
    }),
    compare({
      eyebrow: 'Why MagpieReply',
      title: 'AI you can trust, at a price <em>you can plan</em>',
      head: ['', 'Other helpdesks', 'MagpieReply'],
      rows: [
        ['AI', 'Sold as an add-on', 'Built in from day one'],
        ["When it's unsure", 'It guesses', 'It asks a person'],
        ['Pricing', 'Per seat, plus a fee for every answer', "Flat plans, your team's chats free"],
        ['Channels', 'Extra apps cost extra', 'Every app on every plan'],
        ['Going live', 'Weeks of setup', 'Live in an afternoon'],
      ],
    }),
    bento({
      eyebrow: 'Trust',
      title: 'Safe to put in front of <em>your customers</em>',
      lead: "Your customers' private details stay private, and every answer can be traced back to where it came from.",
      cards: [
        { span: 3, title: 'Private by default', text: 'Personal details are hidden from the AI.', visual: stage({ variant: 'warm', content: V.redact(), pad: 24 }) },
        { span: 3, title: 'Hard to fool', text: 'Tricks and fake requests go to a person.', visual: stage({ content: V.attack(), pad: 24 }) },
        { span: 3, title: 'Their account only', text: 'Each customer sees only their own records.', visual: stage({ content: V.verifyCode(), pad: 24 }) },
        { span: 3, title: 'Every answer on record', text: 'See what Magpie said and why.', visual: stage({ variant: 'warm', content: V.trace(), pad: 24 }) },
      ],
    }),
    section({ id: 'pricing', eyebrow: 'Pricing', title: 'Every channel and an AI agent, <em>from $49</em>', lead: "Flat plans with Magpie built in. Conversations your team handles alone are always free.", inner: pricingTeaser }),
    faq({
      items: [
        ['What is Magpie?', 'Magpie is the AI agent inside MagpieReply. It learns your business from your help center, websites and files, then answers customers on chat, email, WhatsApp and more. Your team can approve its replies, or let it answer on its own.'],
        ['Does it make things up?', "Every reply is checked against your sources before it goes out. If Magpie can't back up an answer, it hands the chat to a person with a short note."],
        ['How long does setup take?', 'Most teams connect their help center and see Magpie answer the same afternoon. There are no flows to draw or scripts to write.'],
        ['Which channels does it work on?', 'Website chat, email, WhatsApp, Instagram, Messenger, Telegram, LINE, TikTok, X and SMS, all in one shared inbox.'],
        ["Can it look up a customer's account?", "Yes. Connect Stripe or Linear in one click. Magpie reads only the records that belong to the customer it's talking to, and it can't change anything."],
        ['What does it cost?', 'Starter is $49 a month and Growth is $149 a month, each with a set number of AI conversations. Larger teams can talk to us about Scale. See <a href="/pricing/">pricing</a>.'],
      ],
    }),
    cta({ lead: 'Set up in an afternoon. Your customers will feel the difference tomorrow.' }),
  ],
};
