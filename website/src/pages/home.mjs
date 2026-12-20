import { LINKS } from '../layout.mjs';
import { bento, cta, dotsBand, faq, features, hero, logos, pair, qcards, rows, section, split, stage, statement, tiles, vs } from '../sections.mjs';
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
      layout: 'split',
      title: 'The AI Helpdesk You Can Trust',
      lead: 'MagpieReply answers your customers in seconds on whatever app they use. Your team steps in only when a person is needed.',
      ctas: [['Get started', LINKS.SIGNUP, 'dark'], ['Try the demo', LINKS.DEMO, 'line']],
      visual: V.heroShowcase(),
    }),
    logos({ text: 'Every app your customers use, in one inbox', items: CHANNEL_CHIPS }),
    demo,
    statement({
      icon: 'shield',
      text: "Fast answers don't matter if they're wrong. Magpie only says what your business knows is true.",
      sub: 'One bad answer about a refund or a price can cost you a customer for good. If Magpie can\'t back up an answer, a person sees it first.',
      ctas: [['Meet Magpie', '/ai-agent/', 'line']],
    }),
    split({
      flip: true,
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
    tiles({
      title: 'Every app, <em>one inbox</em>',
      lead: 'Chat, email, WhatsApp, Instagram and more flow into one list your whole team shares. Magpie can look up Stripe and Linear too.',
      items: [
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
        { logo: 'slack', name: 'Slack' },
        { logo: 'googletranslate', name: 'Google Translate' },
        { logo: 'hubspot', name: 'HubSpot', soon: true },
        { logo: 'shopify', name: 'Shopify', soon: true },
      ],
      link: ['See all integrations', '/integrations/'],
    }),
    split({
      title: 'Every customer in <em>one place</em>',
      lead: 'Every app your customers use flows into one inbox your whole team shares. Nothing slips through the cracks.',
      ticks: [
        '<b>The right person, every time.</b> Work goes to whoever should handle it.',
        '<b>The whole story.</b> Every past chat with every customer in one view.',
        "<b>Clear results.</b> See what's working and what Magpie handled.",
      ],
      link: ['See the shared inbox', '/inbox/'],
      visual: `<div class="tilt">${V.card({ title: 'All open', iconName: 'inbox', right: '<span class="ui-label">7 open</span>', body: `<div>${V.STORE_ROWS.slice(0, 5).map((row, index) => V.convRow({ ...row, on: index === 2 })).join('')}</div>` }).replace('ui-card', 'ui-card full')}</div>`,
    }),
    qcards({
      title: 'Safe to put in front of <em>your customers</em>',
      lead: "Your customers' private details stay private, and every answer can be traced back to where it came from.",
      items: [
        { icon: 'check', title: 'It never makes things up', text: "Every reply is checked against your sources before it goes out. If Magpie can't back up an answer, a person sees it first.", name: 'Fact check', role: 'Early access', href: '/features/fact-check/' },
        { icon: 'hand', title: 'It knows when to step back', text: 'Hard chats go to your team with the full story, so nobody asks the customer twice.', name: 'Draft and Auto', role: 'Early access', href: '/features/draft-and-auto/' },
        { icon: 'lock', title: 'Their account only', text: 'Personal details are hidden from the AI, and each customer sees only their own records.', name: 'Security', role: 'How we keep data safe', href: '/security/' },
      ],
      ctas: [['See how Magpie stays safe', '/security/', 'line']],
    }),
    vs({
      title: 'AI you can trust, at a price <em>you can plan</em>',
      lead: 'Flat plans with Magpie built in. Conversations your team handles alone are always free.',
      rows: [
        ['AI', 'Sold as an add-on', 'Built in from day one'],
        ["When it's unsure", 'It guesses', 'It asks a person'],
        ['Pricing', 'Per seat, plus a fee for every answer', "Flat plans, your team's chats free"],
        ['Channels', 'Extra apps cost extra', 'Every app on every plan'],
        ['Going live', 'Weeks of setup', 'Live in an afternoon'],
      ],
    }),
    rows({
      title: 'Starts supervised, then <em>earns your trust</em>',
      lead: 'Magpie proves itself on your real conversations before it ever answers alone. You decide what it handles and how much it spends.',
      items: [
        { title: 'It learns your business', text: 'From the help content you already have, like your help center and website.', visual: V.knowledge() },
        { title: 'It proves itself', text: 'Magpie replays your real past conversations and you see how its answers compare with your team.', visual: V.replay() },
        { title: 'Your team approves', text: "In Draft mode a person checks every reply until you're ready.", visual: V.modes({ active: 'draft' }) },
        { title: 'It earns autopilot', text: 'Turn on Auto inbox by inbox, with a spending cap you set.', visual: V.modes({ active: 'auto' }) },
      ],
    }),
    bento({
      title: "Built for businesses that live in their <em>customers' messages</em>",
      cards: [
        { span: 3, title: 'Online stores', text: "Answer shoppers while they're still ready to buy.", href: '/online-stores/', linkText: 'See online stores', visual: stage({ variant: 'warm', content: V.phone({ messages: [['them', 'Can I skip next month\'s delivery?', '9:41'], ['me', 'Yes. Go to Account, Subscriptions and pick Skip next delivery.', '9:41'], ['them', 'Done, thanks!', '9:43']] }), pad: 24 }) },
        { span: 3, title: 'Software companies', text: 'Answer billing and bug questions without pulling in your engineers.', href: '/b2b-software/', linkText: 'See B2B software', visual: stage({ variant: 'blue', content: pair(V.linearIssue({ id: 'LED-398', title: 'CSV export fails', status: 'Done', planned: 'Fixed Tuesday' }), V.stripeCharges({ customer: 'maya@brightline.io', rows: [['in_1QxA', 'Nov 1, Team plan', '$49.00', 'Paid', false], ['in_1QxB', 'Nov 1, Team plan', '$49.00', 'Duplicate', true], ['in_1Pw9', 'Oct 1, Team plan', '$49.00', 'Paid', false]] })), pad: 24 }) },
      ],
    }),
    features({
      title: 'One helpdesk. <em>No add-ons.</em>',
      lead: 'Everything your support team needs, with AI built in and one simple bill. Every plan includes Magpie and every channel.',
      center: true,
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
    dotsBand({
      title: 'Every answer on the record',
      lead: 'See what Magpie said and which sources it used, for every reply it writes.',
      ctas: [['See Tests and Traces', '/features/tests-and-traces/', 'line'], ['Read about security', '/security/', 'line']],
    }),
    section({ id: 'pricing', title: 'Every channel and an AI agent, <em>from $49</em>', lead: "Flat plans with Magpie built in. Conversations your team handles alone are always free.", center: true, inner: pricingTeaser }),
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
