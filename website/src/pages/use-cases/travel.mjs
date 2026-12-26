import { duo, pair, photoBand, split, stage } from '../../sections.mjs';
import * as V from '../../visuals.mjs';
import { beforeTheyBuy, comingNext, scene, useCasePage } from './_shared.mjs';
import { channelsCard, chatWidget, contactCard, handoffCard, inboxCard, inboxScene, languagesCard, narrow, pageCard, phoneChat, threadWindow } from './_visuals.mjs';

const HOTEL = { name: 'Alder Bay Hotel', color: '#0b7285' };

const ROWS = [
  { name: 'Marco Rossi', color: '#7048e8', ch: 'instagram', time: '3:20', text: 'Can we get a late check-out on Sunday?', pills: [V.STATUS.drafted] },
  { name: 'Jonas Berg', color: '#495057', ch: 'whatsapp', time: '3:12', text: "Missed the last shuttle, I'm stuck at the airport", pills: [V.STATUS.handed, V.STATUS.urgent] },
  { name: 'Hana Mori', color: '#e8590c', ch: 'whatsapp', time: '2:04', text: 'Our flight lands at 1:40. Can we still check in?', pills: [V.STATUS.solved] },
  { name: 'Léa Martin', color: '#c2255c', ch: 'whatsapp', time: '1:15', text: 'Can I bring a bike on the airport shuttle?', pills: [V.STATUS.solved] },
  { name: 'Sofia Weber', color: '#1971c2', ch: 'email', time: '0:52', text: 'Missed connection in Frankfurt, arriving a day late', pills: [V.STATUS.handed] },
  { name: 'Kenji Sato', color: '#2b8a3e', ch: 'chat', time: '0:30', text: 'Can I cancel my room for free?', pills: [V.STATUS.solved] },
];

const lateCheckIn = phoneChat({
  kind: 'whatsapp',
  width: 240,
  ...HOTEL,
  messages: [
    ['me', 'Hi! Our flight lands at 1:40. Can we still check in tonight?', '2:03'],
    ['them', 'Welcome, Hana! Our front desk is open 24 hours, so you can check in whenever you arrive.', '2:03'],
    ['me', 'Perfect, see you soon 🙏', '2:05'],
  ],
});

const lateCheckOut = inboxScene({
  rows: ROWS,
  listTitle: 'Night shift',
  thread: {
    name: 'Marco Rossi',
    ch: 'instagram',
    badges: [V.pill('Front desk', 'blue')],
    messages: [
      V.msgIn('Hi! Can we get a late check-out on Sunday? Our train is at 4.', 'Marco Rossi · Instagram · 3:20'),
      V.draft({
        text: 'Yes, Marco. Late check-out until 1 pm is free when you ask by the evening before, so Sunday works. I can pass the request to the front desk for you.',
        sources: [{ icon: 'book', name: 'Check-out times' }],
      }),
    ],
    footer: V.composer(),
  },
  side: {
    cards: [
      V.factCheck({ claims: [['Late check-out until 1 pm is free', true], ['Ask by the evening before', true]] }),
      contactCard({ name: 'Marco Rossi', color: '#7048e8', ch: 'instagram', sub: 'Milan, Italy', kv: [['Booking', 'AB-20417'], ['Check-in', 'Nov 14'], ['Nights', '3']], history: [['email', 'Booking confirmation', 'Oct 2']] }),
    ],
  },
  minHeight: 520,
});

export default useCasePage({
  path: '/industries/travel/',
  title: 'For travel and hospitality',
  description: 'Magpie answers booking, change and baggage questions from your policies at any hour, on WhatsApp, chat and email, and hands urgent trips to your team.',
  crumb: 'Travel and hospitality',
  heroCopy: {
    title: 'Answers for travelers, <em>in every time zone.</em>',
    lead: 'Magpie answers booking, change and baggage questions from your own policies at any hour, on the channels travelers use, and hands urgent trips to your team.',
    note: ['Any hour', 'WhatsApp, chat and email', 'A person for urgent trips'],
    visual: stage({
      tone: 'blue',
      pad: 24,
      content: duo(lateCheckIn, narrow(V.sources([{ icon: 'book', name: 'Check-in and arrival', sub: 'Help center', tag: 'Article' }]))),
    }),
  },
  body: [
    beforeTheyBuy({
      title: 'The question <em>right before they book</em>',
      lead: 'Is there parking? Can the dog come? A quick answer keeps people on your site, where they can book with you directly.',
      ticks: [
        '<b>Rooms, extras and breakfast,</b> from your website',
        '<b>Pets, parking and families,</b> from your policies',
        '<b>Groups and events</b> sent to your team with the dates',
      ],
      visual: stage({
        content: pair(
          chatWidget({ title: HOTEL.name, color: HOTEL.color, messages: [['c', 'Can we bring our dog?'], ['m', "Yes, dogs are welcome in our garden rooms for $20 a night. You can add one when you book.", 'Magpie · Pets page']] }),
          handoffCard({ team: 'Events', text: 'Wedding party of 30, two nights in June. Asked about the terrace and a group rate.', assignee: 'Rosa Lind', color: '#0b7285' }),
        ),
      }),
    }),
    split({
      title: 'Changes, cancellations and baggage, <em>from your own rules</em>',
      lead: 'Magpie reads your help center, website and policy files, and answers with the article it used.',
      ticks: [
        '<b>Change and cancellation rules</b>',
        '<b>Baggage, pets and extras</b>',
        '<b>Check-in and arrival times</b>',
        '<b>Every answer lists its source</b>',
      ],
      visual: stage({
        tone: 'mint',
        content: pair(
          pageCard({ url: 'help.alderbayhotel.com/cancellations', label: 'Bookings', title: 'Can I cancel my room for free?', paras: ['Cancel for free until <span class="ui-mark">48 hours before check-in</span>. After that, the first night is charged.'] }),
          chatWidget({ title: HOTEL.name, color: HOTEL.color, sub: 'Website chat · Magpie, Auto', messages: [['c', 'Can I cancel my room for free?'], ['m', 'Yes, until 48 hours before check-in. After that, the first night is charged.', 'Magpie · Fact check passed']] }),
        ),
      }),
    }),
    split({
      flip: true,
      title: 'Where travelers <em>already write</em>',
      lead: 'Travelers message from airports and hotel lobbies. Every channel lands in one inbox, and replies go back on the same app.',
      ticks: [
        '<b>WhatsApp and SMS</b>',
        '<b>Instagram and Messenger</b>',
        '<b>Website chat and email</b>',
        '<b>One inbox</b> for your whole team',
      ],
      link: ['See channels', '/channels/'],
      visual: stage({
        content: pair(
          inboxCard({ title: 'All conversations', rows: [ROWS[0], ROWS[3], ROWS[4], ROWS[5]], active: 1 }),
          channelsCard(['whatsapp', 'instagram', 'chat', 'email']),
        ),
      }),
    }),
    scene({
      title: 'Calm answers at 3 a.m., and <em>a person when it counts</em>',
      screen: lateCheckOut,
      items: [
        ['A guest asks late at night', 'Magpie answers at once, in any time zone.'],
        ['From your own policy', 'With the article it used.'],
        ['Your team, when it matters', 'Urgent trips go straight to a person.'],
      ],
    }),
    split({
      title: 'A person, fast, <em>when a trip goes wrong</em>',
      lead: 'Missed connections and lost bags go straight to your team with a short note, so nobody asks the traveler twice.',
      ticks: [
        '<b>Upset or urgent travelers</b> handed off',
        '<b>A note</b> that sums up the problem',
        '<b>Sent to the team</b> you choose',
        '<b>Magpie keeps answering</b> everyone else',
      ],
      visual: stage({
        tone: 'mint',
        content: pair(
          threadWindow({
            thread: {
              name: 'Jonas Berg',
              ch: 'whatsapp',
              badges: [V.STATUS.urgent],
              messages: [
                V.msgIn("My flight was late and I missed the last shuttle. I'm stuck at the airport.", 'Jonas Berg · WhatsApp · 3:12'),
                V.msgOut("I'm sorry, Jonas. I've asked our night team to help right now, and they'll reply here.", 'Magpie · 3:12'),
              ],
            },
          }),
          handoffCard({ team: 'the night team', text: 'Missed the last shuttle after a late flight. Needs a ride or a room tonight.', assignee: 'Nadia Okafor', color: '#c2570c', priority: 'Urgent' }),
        ),
      }),
    }),
    photoBand({
      photo: 'phone',
      alt: 'Two friends at a cafe table looking at a phone together',
      title: 'A help center in <em>every language</em> you serve',
      lead: 'Publish a version of each article in every language, each on its own address. Magpie reads every published version, and popular articles show in the chat widget.',
      screen: languagesCard([['English', 'help.alderbayhotel.com/en', 'Default'], ['Français', 'help.alderbayhotel.com/fr', 'Published'], ['Italiano', 'help.alderbayhotel.com/it', 'Published'], ['Deutsch', 'help.alderbayhotel.com/de', 'Published']], { quote: false }),
    }),
    comingNext(['Booking changes with approval', 'Phone calls']),
  ],
  relatedKeys: ['stores', 'b2b', 'fintech'],
  faqTitle: 'Questions from <em>travel teams</em>',
  faqItems: [
    ['Can Magpie change a booking?', 'Not yet. Today Magpie answers from your policies and hands booking changes to your team with a note. Actions with approval are coming.'],
    ['Does it work on WhatsApp?', 'Yes. Connect WhatsApp as an inbox and turn Magpie on, in Draft or Auto.'],
    ['What about the middle of the night?', 'In Auto mode, Magpie answers at any hour. Urgent trips still go to whoever is on call.'],
  ],
  close: { title: 'Answers for every traveler, <em>any hour</em>', photo: 'phone' },
});
