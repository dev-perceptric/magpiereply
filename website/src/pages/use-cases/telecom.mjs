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
  title: 'For internet and phone providers',
  description: 'Magpie helps people pick a plan, get through router problems and understand their bill from your own help content, and hands outages and moves to your team.',
  crumb: 'Internet and phone',
  heroCopy: {
    title: 'Help people get connected, <em>and stay that way.</em>',
    lead: "When the internet is down, nobody wants to wait in a queue. Magpie walks people through the steps in your help center, helps new customers pick a plan and hands the rest to your team.",
    note: ['Router steps from your guides', 'Plan questions answered', 'Outages go to people'],
    visual: stage({
      tone: 'blue',
      content: pair(
        chatWidget({ ...LARKWAVE, messages: [['c', 'My router has a red light and no internet.'], ['m', 'Unplug it, wait 30 seconds and plug it back in. Does the light turn white after two minutes?', 'Magpie · Fact check passed']] }),
        V.sources([{ icon: 'book', name: 'Router lights explained', sub: 'Help center', tag: 'Article' }]),
      ),
    }),
  },
  body: [
    beforeTheyBuy({
      title: 'Help new customers <em>pick a plan</em>',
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
      title: 'Router fixes, <em>one step at a time</em>',
      lead: 'Magpie takes the steps from your guide and goes through them with the customer. If they don\'t help, your team picks up with the steps already tried.',
      screen: router,
      items: [
        ['One step per message', 'So people can follow along.'],
        ['From your own guides', 'For the routers you actually supply.'],
        ['A person next', 'If the problem is still there.'],
      ],
    }),
    split({
      title: 'Outages and moves <em>need your team</em>',
      lead: "Magpie can't see your network, so it won't guess about an outage. It collects the address and what's not working, then passes it on.",
      ticks: [
        '<b>Outages</b> marked as urgent and sent to the right team',
        '<b>Moving house, upgrades and leaving</b> go to a person',
        '<b>Your status page,</b> shared when it\'s in your content',
      ],
      visual: stage({ tone: 'mint', content: handoffCard({ team: 'Network', text: 'No signal in Eastfield since this morning. Router restarted twice, lights are normal.', assignee: 'Tom Reyes', color: '#5f3dc4', priority: 'Urgent' }) }),
    }),
    twoUp({
      title: 'Clear about bills, and <em>careful with accounts</em>',
      cards: [
        { title: 'What a bill means', text: 'Magpie explains part months, setup fees and price changes from your billing guide. If you bill through Stripe, it can look up the customer\'s own charges too.', tone: 'mint', screen: V.stripeCharges({ customer: 'mei@example.com', rows: [['Home internet, Plus', 'Dec 1', '$45.00', 'Paid', false], ['Part month, November', 'Dec 1', '$12.00', 'Paid', false]] }) },
        { title: 'Who is asking', text: 'Magpie checks who someone is before it talks about their account, and hides card numbers before it reads a message.', screen: checksCard({ title: 'Checks', right: V.pill('Passed', 'green'), rows: [['Email confirmed with a code', 'Yes', 'green'], ['Card number in the message', 'Hidden', 'blue'], ['Trying to trick Magpie', 'No', 'green']] }) },
      ],
    }),
  ],
  relatedKeys: ['support', 'sales', 'home'],
  faqTitle: 'Questions from <em>providers</em>',
  faqItems: [
    ['Can Magpie check if there\'s an outage?', "No. It doesn't connect to your network tools. It can share your status page, and it sends reports to your team."],
    ['Can it test a line or restart a router?', 'No. It guides the customer through the steps in your help center.'],
    ['Can it change someone\'s plan?', 'No. It explains the options and hands the change to your team.'],
    ['What about people who can\'t get online?', 'They can still reach you from their phone, on WhatsApp or SMS. Magpie answers there too.'],
  ],
  close: { title: 'Shorter queues <em>on a bad day</em>', lead: 'Add your router guides and ask Magpie about a red light.' },
});
