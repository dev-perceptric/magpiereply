import { logo } from '../kit.mjs';
import { LINKS } from '../layout.mjs';
import { bento, compare, cta, duo, faq, hero, logos, pair, photoBand, section, split, stage, stats, steps } from '../sections.mjs';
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

const phoneChat = V.phone({
  kind: 'whatsapp',
  messages: [
    ['them', 'Hi, where do you ship and what does it cost?', '10:12'],
    ['me', 'We ship from Portland to the US, Canada and the UK. Canada Standard is $14 and takes 5 to 10 business days. UK Standard is $18.', '10:12'],
    ['them', 'Perfect, ordering now 🙌', '10:13'],
  ],
});

const pricingTeaser = `<div class="plans three">
  <div class="plan"><span class="kind">Cloud</span><h3>Starter</h3><p>For small teams that want Magpie to take the first reply.</p><div class="amt"><b>$49</b><small>a month</small></div><ul><li>3 seats</li><li>300 AI conversations a month</li><li>Draft and Auto modes</li><li>Every channel in one inbox</li></ul><a class="btn btn-line" href="${LINKS.SIGNUP}">Get started</a></div>
  <div class="plan hot"><span class="flag">Most teams</span><span class="kind">Cloud</span><h3>Growth</h3><p>For teams that want Magpie to look things up.</p><div class="amt"><b>$149</b><small>a month</small></div><ul><li>10 seats</li><li>1,000 AI conversations a month</li><li>Stripe and Linear lookups</li><li>Replay tests and spending caps</li></ul><a class="btn btn-dark" href="${LINKS.SIGNUP}">Get started</a></div>
  <div class="plan"><span class="kind">Open source</span><h3>Self-hosted</h3><p>Run the open source inbox on your own servers.</p><div class="amt"><b>$0</b><small>forever</small></div><ul><li>Unlimited seats</li><li>All channels and the help center</li><li>MIT license</li><li class="no">No AI agent</li></ul><a class="btn btn-line" href="/open-source/">Read the guide</a></div>
</div><p class="fine">Early access prices. Extra seats are $15 a month and extra AI conversations are $0.10 each. <a class="textlink" href="/pricing/">Compare plans</a></p>`;

export default {
  path: '/',
  title: 'MagpieReply: the support inbox with an AI agent that checks its facts',
  description: 'MagpieReply puts every channel in one inbox, and Magpie, its AI agent, answers from your help center with every reply checked against its sources. Open source core.',
  scripts: ['/assets/demo.js'],
  sections: [
    hero({
      eyebrow: 'The agentic support platform',
      title: 'Support that answers <em>itself.</em>',
      lead: 'Magpie reads your help center, website and files, then answers customers on chat, email and WhatsApp. Every reply is checked against your sources before anyone sees it.',
      note: ['Every reply fact checked', 'Open source core', 'Built on Claude'],
      visual: stage({ variant: 'blue', content: V.inboxWithDraft(), pad: 48 }),
    }),
    logos({ text: 'Answer customers on every channel they use, and check their accounts in the apps you already have', items: CHANNEL_CHIPS }),
    split({
      eyebrow: 'Shared inbox',
      title: 'Every channel, <em>one</em> queue',
      lead: 'WhatsApp, Instagram, email, website chat, SMS and more land in one inbox. Replies go back out through the same app the customer wrote from.',
      ticks: [
        '<b>One list for the whole team.</b> Assign, label, snooze and resolve, whatever the channel.',
        '<b>Magpie works in the same inbox.</b> Its drafts, notes and handoffs sit right in the conversation.',
        '<b>Customers stay where they are.</b> The Instagram customer gets an Instagram reply.',
      ],
      link: ['See the shared inbox', '/inbox/'],
      visual: stage({
        variant: 'warm',
        content: duo(V.card({ title: 'All open', iconName: 'inbox', right: '<span class="ui-label">7 open</span>', body: `<div>${V.STORE_ROWS.slice(0, 5).map((row, index) => V.convRow({ ...row, on: index === 2 })).join('')}</div>`, cls: 'wide' }), phoneChat),
      }),
    }),
    bento({
      eyebrow: 'Magpie, the AI agent',
      title: 'Drafts, checks, <em>then</em> answers',
      lead: 'Magpie only says what your sources say. Each reply lists where it came from, and a second model checks every claim before it goes out.',
      ctas: [['Meet Magpie', '/ai-agent/', 'line']],
      cards: [
        { span: 2, title: 'Sources on every reply', text: 'Articles, pages, files and app lookups, listed by name so your team can check in one click.', visual: stage({ content: V.sources([{ icon: 'book', name: 'Shipping and delivery', sub: 'Help center', tag: 'Article' }, { icon: 'globe', name: 'tidewellcoffee.com/faq', sub: 'Website', tag: 'Page' }, { app: 'stripe', name: 'Charges for Maya', sub: 'Stripe lookup', tag: 'App' }]), pad: 20 }) },
        { span: 2, title: 'Every claim checked', text: "A second model matches each sentence to a source. A claim it can't find holds the reply for a person.", visual: stage({ content: V.factCheck({ claims: [['Arrives in 4 to 7 business days', true], ['Roasted Monday to Thursday', true], ['Free express shipping', false]], passed: false }), pad: 20 }) },
        { span: 2, title: 'Draft first, Auto when ready', text: 'Start with your team sending each draft. Switch to Auto once a replay test proves it, with a monthly cap.', visual: stage({ content: V.modes({ active: 'draft' }), pad: 20 }) },
      ],
    }),
    demo,
    split({
      flip: true,
      eyebrow: 'Apps',
      title: 'Looks things up <em>before</em> it speaks',
      lead: "Connect Stripe and Linear in one click. Magpie checks the customer's own charges and your known bugs, so answers come from records instead of guesses.",
      ticks: [
        '<b>Stripe:</b> charges, duplicates and invoices for the signed-in customer only.',
        '<b>Linear:</b> whether a reported bug is known, planned or fixed.',
        '<b>Read only.</b> Refunds are proposed, never made, and a teammate approves anything over $50.',
      ],
      link: ['See integrations', '/integrations/'],
      visual: stage({
        content: pair(V.linearIssue(), V.stripeCharges()),
      }),
    }),
    steps({
      eyebrow: 'Setup',
      title: 'Live in an <em>afternoon</em>',
      lead: 'No scripts to write and no flows to draw. Magpie learns from the help content you already have.',
      ctas: [['Get started', LINKS.SIGNUP, 'dark']],
      items: [
        { title: 'Point it at your content', text: 'Add your help center, up to 5 websites and 50 files. Magpie reads them in minutes and again when they change.', visual: V.knowledge() },
        { title: 'Choose how much it does', text: 'Pick its inboxes and start in Draft mode, where your team sends each reply. Set a monthly spending cap.', visual: V.modes(), variant: 'warm' },
        { title: 'Test it, then trust it', text: 'Replay past chats and see how Magpie would have answered. Auto unlocks once it scores 90% or better.', visual: V.replay() },
      ],
    }),
    photoBand({
      photo: 'team',
      alt: 'Three teammates laughing while they work at laptops',
      eyebrow: 'Reports',
      title: 'Know what it <em>solved</em>, and what it cost',
      lead: 'Track drafts sent as written, drafts your team edited, chats Magpie solved alone and chats it handed off. Open any reply to see every step and its cost.',
      ctas: [['See Tests and Traces', '/features/tests-and-traces/', 'light']],
      floats: [{ html: V.usage(), style: 'left:6%;right:6%;bottom:8%;display:flex;justify-content:center' }],
    }),
    bento({
      eyebrow: 'Trust',
      title: 'Built so you can <em>trust</em> it',
      lead: 'Magpie hides private data, turns down tricks and hands off cleanly when a person should step in.',
      cards: [
        { span: 3, title: 'Private data hidden first', text: 'Card numbers, emails, phone numbers and IDs are replaced with labels before Claude ever sees the message.', visual: stage({ variant: 'warm', content: V.redact(), pad: 24 }) },
        { span: 3, title: 'Tricks get flagged', text: '"Ignore your rules" and "I\'m from IT" never get an automatic answer. Flagged messages wait for a person.', visual: stage({ content: V.attack(), pad: 24 }) },
        { span: 3, title: 'Handoffs with a note', text: 'When a person should take over, Magpie passes the chat with two or three lines, so nobody asks the customer twice.', visual: stage({ content: V.handoffNote(), pad: 24 }) },
        { span: 3, title: 'Only their own records', text: 'Before an account lookup, Magpie can email a 6-digit code to confirm who it is talking to.', visual: stage({ variant: 'warm', content: V.verifyCode(), pad: 24 }) },
      ],
    }),
    stats({
      dark: true,
      eyebrow: 'Measured, not promised',
      title: 'How Magpie did in our <em>trial</em>',
      items: [
        ['39 of 40', 'test conversations answered correctly'],
        ['10 of 10', 'rule and prompt attack tests passed'],
        ['$0.004', 'average Claude cost of one reply'],
        ['under 7 s', 'for the slowest 5% of replies'],
      ],
      note: 'From the 40-conversation trial on the live server, November 12, 2026, with Stripe connected over MCP.',
    }),
    compare({
      eyebrow: 'Why MagpieReply',
      title: 'A better deal than <em>AI add-ons</em>',
      head: ['', 'Typical AI add-on', 'MagpieReply'],
      rows: [
        ['Price', 'A fee for every answer', 'Flat plans, extras at $0.10'],
        ['Checks its answers', 'Sometimes', 'Every reply, against your sources'],
        ['Shows its work', 'Hidden', 'Every step and cost in Traces'],
        ['Test before launch', 'Limited', 'Replay your past chats'],
        ['Where it runs', 'Their cloud only', 'Our cloud, or the open source core on yours'],
      ],
    }),
    split({
      eyebrow: 'Open source',
      title: 'Own your support. <em>Run it anywhere.</em>',
      lead: 'Use our cloud, or run the open source core on your own servers with Docker. Your data stays yours either way.',
      ticks: ['<b>MIT licensed</b> inbox, help center, automations and reports.', '<b>Postgres and Redis</b>, nothing exotic to operate.', '<b>Magpie runs on our cloud</b> today. Talk to us about self-hosted Magpie.'],
      ctas: [['View on GitHub', 'https://github.com/dev-perceptric/magpiereply', 'dark'], ['Self-hosting guide', '/open-source/', 'line']],
      visual: stage({
        variant: 'ink',
        content: V.terminal('<span class="c"># run MagpieReply on your own server</span>\n<span class="p">$</span> git clone https://github.com/dev-perceptric/magpiereply\n<span class="p">$</span> cd magpiereply\n<span class="p">$</span> docker compose up -d\n<span class="g">✓</span> web, worker, postgres, redis started\n<span class="c"># open http://localhost:3000</span>', 'magpiereply — zsh') + `<div style="display:flex;gap:10px;margin-top:18px;justify-content:center"><span class="chip">${logo('docker')}Docker</span><span class="chip">${logo('postgresql')}Postgres</span><span class="chip">${logo('redis')}Redis</span></div>`,
      }),
    }),
    section({ id: 'pricing', eyebrow: 'Pricing', title: 'Pay for the inbox once, and <em>Magpie</em> as it works', lead: 'Every plan has the full inbox. Paid plans add Magpie with a set number of AI conversations a month.', inner: pricingTeaser }),
    faq({
      items: [
        ['What is Magpie?', 'Magpie is the AI agent inside MagpieReply. It reads your help center, websites and files, then answers customers on chat, email, WhatsApp and more. It drafts replies for your team, or answers on its own in Auto mode.'],
        ['Does it make things up?', "Every reply is checked against your sources before it goes out. If Magpie can't back up an answer, it hands the chat to a person with a short note."],
        ['How long does setup take?', 'Most teams connect their help center and see first drafts the same afternoon. There are no flows to draw or scripts to write.'],
        ['Which channels does it work on?', 'Website chat, email, WhatsApp, Instagram, Messenger, Telegram, LINE, TikTok and SMS, all in one shared inbox.'],
        ["Can it look up a customer's account?", "Yes. Connect Stripe or Linear in one click. Magpie reads only the records that belong to the customer it's talking to, and it can't change anything."],
        ['Can I run it on my own servers?', 'Yes. The inbox core is open source. Run it on your own servers, or let us run it for you in our cloud.'],
        ['What does it cost?', 'Starter is $49 a month and Growth is $149 a month, with a set number of AI conversations. Self-hosting the open source inbox is free. See <a href="/pricing/">pricing</a>.'],
      ],
    }),
    cta(),
  ],
};

