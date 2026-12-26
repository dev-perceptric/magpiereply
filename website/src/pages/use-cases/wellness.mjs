import { pair, split, stage } from '../../sections.mjs';
import * as V from '../../visuals.mjs';
import { beforeTheyBuy, scene, twoUp, useCasePage } from './_shared.mjs';
import { chatWidget, contactCard, inboxScene, pageCard, threadWindow } from './_visuals.mjs';

const STUDIO = { name: 'Saltmoor Studio', handle: 'saltmoorstudio', color: '#2b8a3e' };

const ROWS = [
  { name: 'Nina Alvarez', color: '#c2255c', ch: 'instagram', time: '6:02', text: 'Can I freeze my membership for a month?', pills: [V.STATUS.solved] },
  { name: 'Ruth Kim', color: '#1971c2', ch: 'chat', time: '5:48', text: 'Was I charged twice this month?', pills: [V.STATUS.drafted] },
  { name: 'Ava Brooks', color: '#495057', ch: 'email', time: '5:30', text: 'I hurt my knee, is spin still safe?', pills: [V.STATUS.handed] },
  { name: 'Tom Hale', color: '#e67700', ch: 'whatsapp', time: '5:12', text: 'Can I bring a friend on Saturday?', pills: [V.STATUS.solved] },
  { name: 'Maya Ross', color: '#7048e8', ch: 'instagram', time: '22:40', text: 'Can I move my 6 pm spin class to Thursday?', pills: [V.STATUS.solved] },
  { name: 'Diego Silva', color: '#0ca678', ch: 'sms', time: '22:05', text: 'What time does the Elm Street studio open?', pills: [V.STATUS.solved] },
];

const freeze = inboxScene({
  rows: ROWS,
  listTitle: 'Members',
  thread: {
    name: 'Nina Alvarez',
    ch: 'instagram',
    badges: [V.STATUS.solved],
    messages: [
      V.msgIn("Morning! Can I freeze my membership for a month? I'm away in December.", 'Nina Alvarez · Instagram · 6:02'),
      V.msgOut('Yes, up to two months a year. Freeze it in the app under Membership.', 'Magpie · Auto mode'),
      V.msgIn('Done, thank you!', 'Nina Alvarez · 6:04'),
      V.sys('Solved by Magpie'),
    ],
    footer: V.composer(),
  },
  side: {
    right: V.pill('Auto mode', 'blue'),
    cards: [
      V.factCheck({ claims: [['Freeze up to two months a year', true], ['Freeze in the app, under Membership', true]] }),
      contactCard({ name: 'Nina Alvarez', color: '#c2255c', ch: 'instagram', sub: 'nina@example.com', kv: [['Plan', 'Monthly membership'], ['Home studio', 'Elm Street']], history: [['chat', 'Guest pass', 'Oct 18']] }),
    ],
  },
  minHeight: 520,
});

export default useCasePage({
  path: '/industries/wellness/',
  title: 'AI agent for health and wellness',
  description: 'An AI agent for gyms, studios and wellness brands. Magpie answers questions about classes, memberships and prices, and passes personal questions to your team.',
  crumb: 'Health and wellness',
  heroCopy: {
    title: 'An AI agent for gym, studio <em>and wellness members</em>',
    lead: "Magpie answers questions about classes, memberships, opening hours and prices on Instagram, WhatsApp, chat and email. It answers from your own website and policies, and passes health questions and personal requests to your team.",
  },
  tone: 'sky',
  brand: { title: STUDIO.name, color: STUDIO.color },
  chats: [
    { tab: 'New here', icon: 'star', name: 'Lea', ch: 'chat', q: "I've never done yoga. Where do I start?", source: ['globe', 'New here page'], a: "Slow Flow is a good first class, on Tuesday or Saturday. It's free the first time, and you can borrow a mat.", result: 'Checked against your website' },
    { tab: 'A member', icon: 'heart', name: 'Maya', ch: 'instagram', q: 'Can I move my 6 pm spin class tomorrow to Thursday?', source: ['book', 'Changing a class'], a: 'Yes. You can move a class for free up to 2 hours before it starts, in the app under Bookings.', result: 'Checked against your help center' },
    { tab: 'Needs a person', icon: 'hand', name: 'Ava', ch: 'email', q: 'I hurt my knee last week. Is it safe to keep doing spin?', source: ['heart', 'Health question'], a: "I can't give health advice, so I'm passing this to our coaches. They'll reply here.", result: 'Sent to the coaches with a summary', person: true },
  ],
  jobsTitle: 'What Magpie does <em>for gyms and studios</em>',
  jobs: [
    { icon: 'star', title: 'Helps new people get started', text: 'Explains trials, prices, classes and what to bring from your website, so people know what to expect.', asks: ['Which class is for beginners?', 'How much is a trial?'] },
    { icon: 'heart', title: 'Answers members', text: 'Explains freezes, guest passes, class changes and opening hours from your policies, even when the front desk is closed.', asks: ['Can I freeze my membership?', 'Are you open on Sunday?'] },
    { icon: 'hand', title: 'Passes personal questions to your team', text: 'Injuries, complaints and refunds go to a person, with a short summary of the chat.', asks: ['I hurt my knee.', "I'd like to cancel."] },
  ],
  answers: [['Which class is for beginners?', 'globe', 'Your website'], ['Can I freeze my membership?', 'book', 'Help center'], ['Can I bring a friend?', 'book', 'Help center'], ['Are you open on Sunday?', 'globe', 'Opening hours page'], ['Why was I charged twice?', 'stripe', 'Stripe', 'beta']],
  team: [['heart', 'Health and injury questions', "Magpie doesn't give health advice."], ['clock', 'Booking or moving a class', 'Magpie explains how and shares your booking page.'], ['dollar', 'Refunds and cancellations', 'Your team decides, with the details in front of them.'], ['user', 'Personal requests', 'Your team can reply in the same chat.']],
  stories: [
    {
      tab: 'Double payment',
      customer: ['Ruth Adler', 'email'],
      q: 'My membership was taken twice this month.',
      verify: 'code',
      look: ['stripe', 'book'],
      seen: 'Stripe shows two payments of $89.00 on November 1.',
      screen: V.stripeCharges({ customer: 'ruth@example.com', rows: [["Monthly membership","Nov 1, 06:00","$89.00","Paid",false],["Monthly membership","Nov 1, 06:00","$89.00","Duplicate",true]] }),
      facts: ['Two payments of $89.00', 'Both on November 1'],
      a: "You're right, Ruth. Your membership was charged twice on November 1. I'm asking the front desk to refund one of them.",
      person: { name: 'Jess Moreau', team: 'the front desk', why: 'Refunds always need a person, and the summary already says what happened.', note: 'The November membership was charged twice, $89.00 each time. Ruth would like one payment back.', reply: "Hi Ruth, I've refunded the extra $89.00. It takes 5 to 10 business days to reach your card." },
    },
    {
      tab: 'Move a class',
      customer: ['Maya Ross', 'instagram'],
      q: 'Can I move my 6 pm spin class tomorrow to Thursday?',
      look: ['book', 'globe'],
      seen: 'Your booking rules say when a class can be moved.',
      screen: pageCard({ url: "help.saltmoorstudio.com", label: "Help center", title: "Changing a class", paras: ["You can move a class for free <span class=\"ui-mark\">up to 2 hours before it starts</span>, in the app under Bookings."] }),
      facts: ['Moving a class is free', 'Up to 2 hours before it starts'],
      a: 'Yes. You can move a class for free up to 2 hours before it starts, in the app under Bookings.',
    },
    {
      tab: 'Knee injury',
      customer: ['Omar Haddad', 'whatsapp'],
      q: 'I hurt my knee last week. Is it safe to keep doing spin?',
      asked: "This is a health question, and Magpie doesn't give health advice.",
      a: "I can't give health advice, so I'm passing this to our coaches. They'll reply here.",
      person: { name: 'Dana Kim', team: 'the coaches', why: 'Dana knows what the question is before opening the chat.', note: 'Omar hurt a knee last week and asks if spin classes are safe.', reply: 'Hi Omar, sorry to hear that. Please ask your doctor first. Then we can plan some easier classes together.' },
    },
  ],
  body: [
    beforeTheyBuy({
      title: 'Answer new people <em>before their first class</em>',
      lead: "New people often want to know what to bring and which class to pick. Magpie answers from your website, so they know what to expect before they come.",
      ticks: [
        '<b>Trials, passes and memberships,</b> with your own prices',
        '<b>Which class</b> suits a beginner',
        '<b>What to bring,</b> and where to park',
      ],
      visual: stage({
        content: pair(
          pageCard({ url: 'saltmoorstudio.com/new-here', label: 'New here', title: 'Your first class', paras: ['Start with <span class="ui-mark">Slow Flow on Tuesday or Saturday</span>. Your first class is free, and we have mats.'] }),
          chatWidget({ title: STUDIO.name, color: STUDIO.color, messages: [['c', "I've never done yoga. Where do I start?"], ['m', 'Slow Flow is a good first class, on Tuesday or Saturday. It\'s free the first time, and you can borrow a mat.', 'Magpie · New here page']] }),
        ),
      }),
    }),
    split({
      title: 'Explain freezes, passes and changes <em>from your policies</em>',
      lead: 'Magpie answers from your policies and studio pages, so members get the right answer even when the front desk is closed.',
      ticks: [
        '<b>Freezes, upgrades</b> and cancellations',
        '<b>Class packs</b> and guest passes',
        '<b>Opening hours</b> and locations',
        '<b>Every answer</b> lists its source',
      ],
      visual: stage({
        tone: 'mint',
        content: pair(
          pageCard({ url: 'help.saltmoorstudio.com/guest-passes', label: 'Membership', title: 'Can I bring a friend?', paras: ['Each member gets <span class="ui-mark">one free guest pass a month</span>. Book it in the app.'] }),
          chatWidget({ title: STUDIO.name, color: STUDIO.color, sub: 'Website chat · Magpie, Auto', messages: [['c', 'Can I bring a friend to class?'], ['m', 'Yes! Each member gets one free guest pass a month. Book it in the app.', 'Magpie · Fact check passed']] }),
        ),
      }),
    }),
    scene({
      title: 'Answer members <em>when the front desk is closed</em>',
      screen: freeze,
      items: [
        ['A member asks', 'Late at night or early in the morning.'],
        ['From your schedule page', 'With the page it used.'],
        ['Your team gets personal questions', 'With a note for your team.'],
      ],
    }),
    twoUp({
      title: 'Reply where members write, <em>and pass on personal questions</em>',
      cards: [
        {
          title: 'Where members already message you',
          text: "Instagram and Messenger DMs, WhatsApp, SMS, website chat and email land in one inbox for every location, with Magpie's answer ready.",
          screen: V.channelsGrid(['instagram', 'messenger', 'whatsapp', 'sms', 'chat', 'email']),
        },
        {
          title: 'Personal questions go to people',
          text: "Magpie only answers from your own content, so it doesn't give health advice. Personal or sensitive questions go to your team with a short note, and private details are hidden first.",
          tone: 'mint',
          screen: threadWindow({
            thread: {
              name: 'Ava Brooks',
              ch: 'email',
              badges: [V.STATUS.handed],
              messages: [
                V.msgIn('I hurt my knee last week. Is it safe to keep doing spin?', 'Ava Brooks · Email'),
                V.note('Member asks about training with a knee injury. Please reply personally.', 'Handoff note · Coaching team'),
              ],
            },
          }),
        },
      ],
    }),
  ],
  faqTitle: 'Questions from <em>wellness teams</em>',
  faqItems: [
    ['Does Magpie give health advice?', 'No. Magpie only answers from the content you give it, and personal or health questions go to your team.'],
    ['Can Magpie book classes?', 'Not yet. It answers schedule questions and links to your booking page from your help content.'],
    ['Does it work on Instagram?', 'Yes. Connect Instagram as an inbox and turn Magpie on, in Draft or Auto.'],
  ],
  close: { title: 'Try Magpie <em>with your own members\' questions</em>', lead: 'Add your website and policies, ask Magpie what members ask, and check its answers before members see them.' },
});
