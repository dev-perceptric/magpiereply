import { pair, split, stage } from '../../sections.mjs';
import * as V from '../../visuals.mjs';
import { beforeTheyBuy, scene, useCasePage } from './_shared.mjs';
import { chatWidget, contactCard, handoffCard, inboxScene, pageCard, threadWindow } from './_visuals.mjs';

const HOTEL = { name: 'Alder Bay Hotel', color: '#0b7285' };

const ROWS = [
  { name: 'Marco Rossi', color: '#7048e8', ch: 'instagram', time: '3:20', text: 'Can we get a late check-out on Sunday?', pills: [V.STATUS.drafted] },
  { name: 'Jonas Berg', color: '#495057', ch: 'whatsapp', time: '3:12', text: "Missed the last shuttle, I'm stuck at the airport", pills: [V.STATUS.handed, V.STATUS.urgent] },
  { name: 'Hana Mori', color: '#e8590c', ch: 'whatsapp', time: '2:04', text: 'Our flight lands at 1:40. Can we still check in?', pills: [V.STATUS.solved] },
  { name: 'Léa Martin', color: '#c2255c', ch: 'whatsapp', time: '1:15', text: 'Can I bring a bike on the airport shuttle?', pills: [V.STATUS.solved] },
  { name: 'Sofia Weber', color: '#1971c2', ch: 'email', time: '0:52', text: 'Missed connection in Frankfurt, arriving a day late', pills: [V.STATUS.handed] },
  { name: 'Kenji Sato', color: '#2b8a3e', ch: 'chat', time: '0:30', text: 'Can I cancel my room for free?', pills: [V.STATUS.solved] },
];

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
  title: 'AI agent for travel and hospitality',
  description: 'An AI agent for hotels and travel companies. Magpie answers questions about bookings, cancellations and arrival from your own policies, and passes changes to your team.',
  crumb: 'Travel and hospitality',
  heroCopy: {
    title: 'An AI agent for hotels and travel companies\' <em>guest questions</em>',
    lead: 'Magpie answers questions about rooms, bookings, cancellations, baggage and arrival times on WhatsApp, chat and email, day and night. It answers from your own website and policies, and passes booking changes and urgent trips to your team.',
  },
  tone: 'blue',
  brand: { title: HOTEL.name, color: HOTEL.color },
  chats: [
    { tab: 'Before booking', icon: 'building', name: 'Nina', ch: 'chat', q: 'Can we bring our dog?', source: ['globe', 'Pets page'], a: 'Yes, dogs are welcome in our garden rooms for $20 a night. You can add one when you book.', result: 'Checked against your website' },
    { tab: 'Before arrival', icon: 'plane', name: 'Hana', ch: 'whatsapp', q: 'Our flight lands at 1:40. Can we still check in tonight?', source: ['book', 'Check-in and arrival'], a: 'Yes. Our front desk is open 24 hours, so you can check in whenever you arrive.', result: 'Checked against your help center' },
    { tab: 'Needs a person', icon: 'hand', name: 'Jonas', ch: 'whatsapp', q: "I missed the last shuttle and I'm stuck at the airport.", source: ['clock', 'Urgent trip'], a: "I'm sorry, Jonas. I've asked our night team to help, and they'll reply here.", result: 'Sent to the night team as urgent', person: true },
  ],
  jobsTitle: 'What Magpie does <em>for hotels and travel companies</em>',
  jobs: [
    { icon: 'tag', title: 'Answers questions before a booking', text: 'Explains rooms, extras, parking and pets from your website, so people can decide and book with you directly.', asks: ['Is breakfast included?', 'Can we bring our dog?'] },
    { icon: 'plane', title: 'Helps guests before they arrive', text: 'Explains check-in times, baggage and cancellation rules from your policies, at any hour and on the app the guest uses.', asks: ['Can we check in at 2 a.m.?', 'Can I cancel for free?'] },
    { icon: 'hand', title: 'Passes changes and emergencies to staff', text: 'Your team gets booking changes, missed connections and lost bags with a short summary of what happened.', asks: ['Please move us to Friday.', 'I missed the last shuttle.'] },
  ],
  answers: [['Is breakfast included?', 'globe', 'Rooms page'], ['Can we bring our dog?', 'globe', 'Pets page'], ['Can I cancel for free?', 'book', 'Help center'], ['When can we check in?', 'book', 'Help center'], ['How many bags can I bring?', 'file', 'Baggage policy']],
  team: [['swap', 'Booking changes', "Magpie explains the rules, and your team makes the change."], ['clock', 'Urgent trips', 'Missed connections and lost bags are marked as urgent.'], ['users', 'Groups and events', 'Your team gets the dates, the group size and the request.'], ['heart', 'Upset guests', 'They reach a person who has already seen the chat.']],
  stories: [
    {
      tab: 'Late check-in',
      customer: ['Hana Mori', 'whatsapp'],
      q: 'Our flight lands at 1:40. Can we still check in tonight?',
      look: ['book', 'globe'],
      seen: 'The arrival article gives the opening hours of the front desk.',
      screen: pageCard({ url: "help.alderbayhotel.com", label: "Help center", title: "Check-in and arrival", paras: ["Our <span class=\"ui-mark\">front desk is open 24 hours</span>, so you can check in whenever you arrive."] }),
      facts: ['The front desk is open 24 hours', 'Guests can check in at any time'],
      a: 'Yes. Our front desk is open 24 hours, so you can check in whenever you arrive.',
    },
    {
      tab: 'Missed shuttle',
      customer: ['Jonas Berg', 'whatsapp'],
      q: "I missed the last shuttle and I'm stuck at the airport.",
      asked: 'Jonas needs help tonight, so Magpie marks the chat as urgent.',
      a: "I'm sorry, Jonas. I've asked our night team to help, and they'll reply here.",
      person: { name: 'Nadia Okafor', team: 'the night team', why: 'Nadia sees where Jonas is and what is needed.', note: 'Missed the last shuttle after a late flight. Needs a ride to the hotel tonight. Marked as urgent.', reply: "Hi Jonas, it's Nadia at the front desk. A taxi will pick you up at Terminal 2 in 15 minutes." },
    },
    {
      tab: 'Cancel a booking',
      customer: ['Nina Costa', 'email'],
      q: 'Can I cancel my booking for Friday without paying?',
      look: ['file', 'book'],
      seen: 'Your cancellation policy gives the exact time limit.',
      screen: pageCard({ url: "Cancellation policy.pdf", label: "File", title: "Cancellation policy", paras: ["Cancel for free <span class=\"ui-mark\">until 48 hours before check-in</span>. After that, the first night is charged."] }),
      facts: ['Free until 48 hours before check-in', 'After that, the first night is charged'],
      a: 'You can cancel for free until 48 hours before check-in. After that, we charge the first night.',
    },
  ],
  body: [
    beforeTheyBuy({
      title: 'Answer questions <em>before people book</em>',
      lead: 'People often ask about parking, pets or breakfast before they choose a hotel. Magpie answers from your website while they\'re still there, so they can book with you directly.',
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
      title: 'Explain cancellations and baggage <em>from your own rules</em>',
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
    scene({
      title: 'Reply to guests <em>during the night</em>',
      screen: lateCheckOut,
      items: [
        ['A guest asks late at night', 'Magpie answers at once, in any time zone.'],
        ['From your own policy', 'With the article it used.'],
        ['Your team gets the urgent ones', 'Urgent trips go straight to a person.'],
      ],
    }),
    split({
      title: 'Send urgent trips <em>to a person</em>',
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
  ],
  faqTitle: 'Questions from <em>travel teams</em>',
  faqItems: [
    ['Can Magpie change a booking?', 'With your approval. If you connect your booking system through its API, Magpie can ask for the change and an admin approves it first. Otherwise it hands the change to your team with a note.'],
    ['Does it work on WhatsApp?', 'Yes. Connect WhatsApp as an inbox and turn Magpie on, in Draft or Auto.'],
    ['What about the middle of the night?', 'In Auto mode, Magpie answers at any hour. Urgent trips still go to whoever is on call.'],
  ],
  close: { title: 'Try Magpie <em>with your own guests\' questions</em>', lead: 'Add your website and policies, ask Magpie what guests ask at the front desk, and check its answers before guests see them.' },
});
