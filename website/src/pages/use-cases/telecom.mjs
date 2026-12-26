import { pair, split, stage } from '../../sections.mjs';
import * as V from '../../visuals.mjs';
import { beforeTheyBuy, scene, twoUp, useCasePage } from './_shared.mjs';
import { chatWidget, checksCard, handoffCard, inboxScene, pageCard } from './_visuals.mjs';

const LARKWAVE = { title: 'Larkwave', color: '#3b4fb8' };

const ROWS = [
  { name: 'Kofi Mensah', color: '#e8590c', ch: 'chat', time: '1m', text: 'My router has a red light and no internet', pills: [V.STATUS.solved] },
  { name: 'Ines Duarte', color: '#7048e8', ch: 'whatsapp', time: '5m', text: 'Which plan is good for three people working at home?', pills: [V.STATUS.solved] },
  { name: 'Daniel Roy', color: '#1971c2', ch: 'chat', time: '9m', text: 'No signal since this morning in Eastfield', pills: [V.STATUS.handed, V.STATUS.urgent] },
  { name: 'Mei Tan', color: '#c2255c', ch: 'email', time: '18m', text: 'Why is my bill higher this month?', pills: [V.STATUS.drafted] },
  { name: 'Luis Ortega', color: '#2b8a3e', ch: 'chat', time: '27m', text: "I'm moving house in May", pills: [V.STATUS.handed] },
];

const router = inboxScene({
  rows: ROWS,
  thread: {
    name: 'Kofi Mensah',
    ch: 'chat',
    badges: [V.STATUS.solved],
    messages: [
      V.msgIn('My router has a red light and no internet.', 'Kofi Mensah · Website chat · 8:20 pm'),
      V.msgOut('A red light usually means the router lost its connection. Unplug it, wait 30 seconds and plug it back in. Does the light turn white after two minutes?', 'Magpie · 8:20 pm'),
      V.msgIn("It's white now and I'm back online, thank you!", 'Kofi · 8:24 pm'),
      V.sys('Solved by Magpie'),
    ],
    footer: V.composer(),
  },
  side: {
    right: V.pill('Auto mode', 'blue'),
    cards: [
      V.factCheck({ claims: [['Red light means no connection', true], ['Wait 30 seconds', true]] }),
      V.sources([{ icon: 'book', name: 'Router lights explained', sub: 'Help center', tag: 'Article' }]),
    ],
  },
});

export default useCasePage({
  path: '/industries/telecom/',
  title: 'AI agent for internet and phone providers',
  description: 'An AI agent for internet and phone providers. Magpie helps customers compare plans, fix router problems and understand their bill, and sends outages to your team.',
  crumb: 'Internet and phone',
  heroCopy: {
    title: 'An AI agent for internet <em>and phone providers</em>',
    lead: "Magpie helps customers choose a plan, fix common router problems and understand their bill. It answers from your own plans page and help guides, and sends outages, house moves and account changes to your team.",
  },
  tone: 'blue',
  brand: LARKWAVE,
  chats: [
    { tab: 'Router problem', icon: 'wifi', name: 'Kofi', ch: 'chat', q: 'My router has a red light and no internet.', source: ['book', 'Router lights explained'], a: 'Unplug it, wait 30 seconds and plug it back in. Does the light turn white after two minutes?', result: 'Checked against your router guide' },
    { tab: 'Choosing a plan', icon: 'tag', name: 'Ines', ch: 'whatsapp', q: 'Which plan is good for three people working at home?', source: ['globe', 'Plans page'], a: "Plus should suit you. It's 300 Mbps for $45 a month, and it's made for three or four people online at once.", result: 'Checked against your plans page' },
    { tab: 'Needs a person', icon: 'hand', name: 'Daniel', ch: 'sms', q: 'No signal since this morning in Eastfield.', source: ['clock', 'Possible outage'], a: "Thanks, Daniel. I've passed this to our network team with your area, and they'll reply here.", result: 'Sent to Network as urgent', person: true },
  ],
  jobsTitle: 'What Magpie does <em>for internet and phone providers</em>',
  jobs: [
    { icon: 'tag', title: 'Helps people choose a plan', text: 'Compares speeds, prices and contract lengths from your plans page, in plain words.', asks: ['Which plan do I need?', 'How long is the contract?'] },
    { icon: 'wifi', title: 'Guides customers through common fixes', text: 'Takes the steps from your router and phone guides, and goes through them with the customer one at a time.', asks: ['My router has a red light.', 'How do I change my password?'] },
    { icon: 'hand', title: 'Sends other cases to the right team', text: 'Outages, house moves and cancellations go to a person, with the address and the steps already tried.', asks: ['No signal in Eastfield.', "I'm moving house in May."] },
  ],
  answers: [['Which plan suits three people?', 'globe', 'Plans page'], ['What does a red light mean?', 'book', 'Help center'], ['How do I set up my router?', 'file', 'Router guide'], ['What is a part-month charge?', 'book', 'Billing guide'], ['What did I pay in December?', 'stripe', 'Stripe', 'beta']],
  team: [['wifi', 'Outages', "Magpie can't see your network, so your team checks these."], ['swap', 'Plan changes and house moves', 'Your team makes the change after Magpie collects the details.'], ['dollar', 'Refunds and credits', 'Your team decides, with the bill question explained.'], ['user', 'Customers who want to leave', 'They get a person straight away.']],
  stories: [
    {
      tab: 'Red router light',
      customer: ['Kofi Mensah', 'chat'],
      q: 'My router has a red light and no internet.',
      look: ['book', 'file'],
      seen: 'Your router guide says what a red light means and how to fix it.',
      screen: pageCard({ url: "help.larkwave.com", label: "Help center", title: "Router lights explained", paras: ["Red means no connection. <span class=\"ui-mark\">Unplug it, wait 30 seconds and plug it back in.</span>"] }),
      facts: ['A red light means no connection', 'Wait 30 seconds before plugging it in'],
      a: 'Unplug it, wait 30 seconds and plug it back in. Does the light turn white after two minutes?',
    },
    {
      tab: 'No signal',
      customer: ['Daniel Novak', 'sms'],
      q: 'No signal since this morning in Eastfield.',
      asked: "Magpie can't see your network, so it doesn't guess about an outage.",
      a: "Thanks, Daniel. I've passed this to our network team with your area, and they'll reply here.",
      person: { name: 'Tom Reyes', team: 'the network team', why: 'The area and the start time are already in the summary.', note: 'No signal in Eastfield since this morning. Marked as urgent.', reply: "Hi Daniel, a mast in Eastfield is down, and we're fixing it now. I'll text you when it's back." },
    },
    {
      tab: 'Bill question',
      customer: ['Mei Tan', 'whatsapp'],
      q: 'How much did I pay in December?',
      verify: 'code',
      look: ['stripe', 'book'],
      seen: 'Stripe shows one payment in December.',
      screen: V.stripeCharges({ customer: 'mei@example.com', rows: [["Home internet, Plus","Dec 1","$45.00","Paid",false],["Home internet, Plus","Nov 1","$45.00","Paid",false]] }),
      facts: ['$45.00 on December 1', 'It is for the Plus plan'],
      a: 'You paid $45.00 on December 1, for your Plus plan.',
    },
  ],
  body: [
    beforeTheyBuy({
      title: 'Compare plans <em>for new customers</em>',
      lead: "Speeds and contracts are confusing when you don't buy them often. Magpie compares the plans on your site in plain words, so people feel sure before they sign up.",
      ticks: [
        '<b>Which speed</b> suits their home',
        '<b>What it costs,</b> now and after an offer ends',
        '<b>How long</b> the contract runs, and what setup involves',
      ],
      visual: stage({
        content: pair(
          pageCard({ url: 'larkwave.example/plans', label: 'Plans', title: 'Home internet', paras: ['Plus is <span class="ui-mark">300 Mbps for $45 a month</span>, and suits three or four people online at once.'] }),
          chatWidget({ ...LARKWAVE, messages: [['c', 'Which plan is good for three people working at home?'], ['m', 'Plus should suit you. It\'s 300 Mbps for $45 a month, and it\'s made for three or four people online at once.', 'Magpie · Plans page']] }),
        ),
      }),
    }),
    scene({
      tone: 'blue',
      title: 'Go through router fixes <em>one step at a time</em>',
      lead: 'Magpie takes the steps from your guide and goes through them with the customer. If they don\'t help, your team picks up with the steps already tried.',
      screen: router,
      items: [
        ['One step per message', 'So people can follow along.'],
        ['From your own guides', 'For the routers you actually supply.'],
        ['A person next', 'If the problem is still there.'],
      ],
    }),
    split({
      title: 'Send outages and house moves <em>to your team</em>',
      lead: "Magpie can't see your network, so it won't guess about an outage. It collects the address and what's not working, then passes it on.",
      ticks: [
        '<b>Outages</b> marked as urgent and sent to the right team',
        '<b>Moving house, upgrades and leaving</b> go to a person',
        '<b>Your status page,</b> shared when it\'s in your content',
      ],
      visual: stage({ tone: 'mint', content: handoffCard({ team: 'Network', text: 'No signal in Eastfield since this morning. Router restarted twice, lights are normal.', assignee: 'Tom Reyes', color: '#5f3dc4', priority: 'Urgent' }) }),
    }),
    twoUp({
      title: 'Explain bills, <em>and check who is asking</em>',
      cards: [
        { title: 'What a bill means', text: 'Magpie explains part months, setup fees and price changes from your billing guide. If you bill through Stripe, it can look up the customer\'s own charges too.', tone: 'mint', screen: V.stripeCharges({ customer: 'mei@example.com', rows: [['Home internet, Plus', 'Dec 1', '$45.00', 'Paid', false], ['Part month, November', 'Dec 1', '$12.00', 'Paid', false]] }) },
        { title: 'Who is asking', text: 'Magpie checks who someone is before it talks about their account, and hides card numbers before it reads a message.', screen: checksCard({ title: 'Checks', right: V.pill('Passed', 'green'), rows: [['Email confirmed with a code', 'Yes', 'green'], ['Card number in the message', 'Hidden', 'blue'], ['Trying to trick Magpie', 'No', 'green']] }) },
      ],
    }),
  ],
  faqTitle: 'Questions from <em>providers</em>',
  faqItems: [
    ['Can Magpie check if there\'s an outage?', "No. It doesn't connect to your network tools. It can share your status page, and it sends reports to your team."],
    ['Can it test a line or restart a router?', 'No. It guides the customer through the steps in your help center.'],
    ['Can it change someone\'s plan?', 'No. It explains the options and hands the change to your team.'],
    ['What about people who can\'t get online?', 'They can still reach you from their phone, on WhatsApp or SMS. Magpie answers there too.'],
  ],
  close: { title: 'Try Magpie <em>with your own guides</em>', lead: 'Add your plans page and router guides, ask Magpie what customers ask, and check its answers before customers see them.' },
});
