import { duo, pair, split, stage } from '../../sections.mjs';
import * as V from '../../visuals.mjs';
import { beforeTheyBuy, scene, twoUp, useCasePage } from './_shared.mjs';
import { chatWidget, contactCard, handoffCard, inboxScene, narrow, pageCard, phoneChat, threadWindow } from './_visuals.mjs';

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
  title: 'For health and wellness',
  description: 'Magpie answers membership, booking and billing questions for gyms, studios and wellness brands, answers only from your content, and hands anything personal to your team.',
  crumb: 'Health and wellness',
  heroCopy: {
    title: 'Calm, quick answers <em>for your members.</em>',
    lead: 'Magpie answers membership, booking and billing questions for gyms, studios and wellness brands, and hands anything personal to your team.',
    note: ['Instagram, WhatsApp and chat', 'Only from your content', 'Personal questions to people'],
    visual: stage({
      tone: 'sky',
      pad: 24,
      content: duo(
        phoneChat({
          kind: 'instagram',
          width: 240,
          ...STUDIO,
          messages: [
            ['me', 'Hi! Can I move my 6 pm spin class tomorrow to Thursday?'],
            ['them', "Yes. You can move a class for free up to 2 hours before it starts, in the app under Bookings. Thursday's spin classes are at 7 am and 6 pm."],
            ['me', 'Moved it, thanks! 🙌'],
          ],
        }),
        narrow(V.factCheck({ claims: [['Move for free up to 2 hours before', true], ['Thursday spin at 7 am and 6 pm', true]] })),
      ),
    }),
  },
  body: [
    beforeTheyBuy({
      title: 'Welcome people <em>before their first class</em>',
      lead: "Starting something new can feel a bit scary. A friendly answer about what to bring or which class to pick makes it easier to say yes.",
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
      title: 'Freezes, class packs <em>and cancellations</em>',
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
    split({
      flip: true,
      state: 'beta',
      title: 'Membership charges, <em>explained</em>',
      lead: "Connect Stripe and Magpie explains a member's own charges and spots double payments. Refunds stay with your team.",
      ticks: [
        '<b>Charges explained</b> with their date and amount',
        '<b>Double payments</b> flagged',
        '<b>Only for the member</b> who proved who they are',
        '<b>Refunds</b> go to your team',
      ],
      visual: stage({
        content: pair(
          V.stripeCharges({ customer: 'ruth@example.com', rows: [['Monthly membership', 'Nov 1, 06:00', '$89.00', 'Paid', false], ['Monthly membership', 'Nov 1, 06:00', '$89.00', 'Duplicate', true]] }),
          handoffCard({ team: 'the front desk', text: 'Member was charged $89 twice on Nov 1 and would like the extra charge back. Refunds of $50 or more need a teammate.', assignee: 'Jess Moreau', color: '#2b8a3e' }),
        ),
      }),
    }),
    scene({
      title: 'Members looked after, <em>even when the desk is closed</em>',
      screen: freeze,
      items: [
        ['A member asks', 'Late at night or early in the morning.'],
        ['From your schedule page', 'With the page it used.'],
        ['People for the personal', 'With a note for your team.'],
      ],
    }),
    twoUp({
      title: 'Where members write, and <em>people for the personal</em>',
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
  relatedKeys: ['stores', 'b2b', 'fintech'],
  faqTitle: 'Questions from <em>wellness teams</em>',
  faqItems: [
    ['Does Magpie give health advice?', 'No. Magpie only answers from the content you give it, and personal or health questions go to your team.'],
    ['Can Magpie book classes?', 'Not yet. It answers schedule questions and links to your booking page from your help content.'],
    ['Does it work on Instagram?', 'Yes. Connect Instagram as an inbox and turn Magpie on, in Draft or Auto.'],
  ],
  close: { title: 'Calm answers <em>for every member</em>', photo: 'phone' },
});
