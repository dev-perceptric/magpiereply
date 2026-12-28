import { pair, split, stage } from '../../sections.mjs';
import * as V from '../../visuals.mjs';
import { procedureCard } from '../product/_agent-visuals.mjs';
import { beforeTheyBuy, scene, useCasePage } from './_shared.mjs';
import { handoffCard, inboxScene, pageCard } from './_visuals.mjs';

const FERNBROOK = { title: 'Fernbrook Home Services', color: '#9a4a16' };

const ROWS = [
  { name: 'Owen Clarke', color: '#1971c2', ch: 'chat', time: '1m', text: 'Water is coming through the kitchen ceiling', pills: [V.STATUS.handed, V.STATUS.urgent] },
  { name: 'Lena Fischer', color: '#e8590c', ch: 'whatsapp', time: '6m', text: 'Do you cover Milton? I need a boiler service', pills: [V.STATUS.solved] },
  { name: 'Marco Silva', color: '#2b8a3e', ch: 'chat', time: '14m', text: 'How much is it to fit a new tap?', pills: [V.STATUS.handed] },
  { name: 'Ruth Adler', color: '#7048e8', ch: 'email', time: '30m', text: 'Can I move my visit to next week?', pills: [V.STATUS.handed] },
  { name: 'Ben Okafor', color: '#c2255c', ch: 'instagram', time: '44m', text: 'Are you open on Sundays?', pills: [V.STATUS.solved] },
];

const leak = inboxScene({
  rows: ROWS,
  thread: {
    name: 'Owen Clarke',
    ch: 'chat',
    badges: [V.STATUS.urgent],
    messages: [
      V.msgIn('Water is coming through the kitchen ceiling!', 'Owen Clarke · Website chat · 6:51 am'),
      V.msgOut("I'm getting our team now. If you can, turn off the main water valve, which is usually under the kitchen sink.", 'Magpie · From "What to do in a leak"'),
      V.sys('Handed to Emergencies · Urgent'),
      V.msgOut("Hi Owen, it's Tom. What's your address? I'll check who's closest.", 'Tom Reyes · 6:53 am'),
    ],
    footer: V.composer(),
  },
  side: {
    right: V.pill('Handed off', 'amber'),
    cards: [
      handoffCard({ team: 'Emergencies', text: 'Active leak through a kitchen ceiling. Customer has been told how to turn off the water.', assignee: 'Tom Reyes', color: '#5f3dc4', priority: 'Urgent' }),
      V.sources([{ icon: 'book', name: 'What to do in a leak', sub: 'Help center', tag: 'Article' }]),
    ],
  },
});

export default useCasePage({
  path: '/industries/home-services/',
  title: 'AI agent for home services',
  description: 'An AI agent for plumbers, electricians, cleaners and other home services. Magpie answers questions about areas, prices and hours, and collects details for new jobs.',
  crumb: 'Home services',
  heroCopy: {
    title: 'An AI agent for <em>home service businesses</em>',
    lead: "Magpie answers customers of plumbers, electricians, cleaners and other home services while you're out on a job. It explains the areas you cover, your prices and your hours, then collects the details of new jobs for your team.",
  },
  tone: 'gray',
  brand: FERNBROOK,
  chats: [
    { tab: 'Prices and areas', icon: 'tag', name: 'Lena', ch: 'whatsapp', q: 'Do you cover Milton? I need a boiler service.', source: ['globe', 'Areas and prices'], a: 'Yes, we cover Milton. A boiler service is $120 and takes about an hour.', result: 'Checked against your website' },
    { tab: 'New job', icon: 'wrench', name: 'Marco', ch: 'chat', q: 'I bought a new kitchen tap. Can you fit it?', source: ['list', 'Following your steps for a new job'], a: "We can. What's the address, and which mornings suit you this week?", result: 'Collecting the job details for you' },
    { tab: 'Emergency', icon: 'hand', name: 'Owen', ch: 'chat', q: 'Water is coming through the kitchen ceiling!', source: ['clock', 'Emergency'], a: "I'm getting our team now. If you can, turn off the main water valve, which is usually under the kitchen sink.", result: 'Sent to Emergencies as urgent', person: true },
  ],
  jobsTitle: 'What Magpie does <em>for home services</em>',
  jobs: [
    { icon: 'tag', title: 'Answers questions about your service', text: "Explains your areas, prices, hours and what's included from your website, while you're busy with a customer.", asks: ['Do you cover Milton?', 'How much is a boiler service?'] },
    { icon: 'list', title: 'Collects details for new jobs', text: "Asks what the job is, where it is and when suits the customer. You get a short note, ready to confirm.", asks: ['Can you fit a new tap?', 'I need a quote for rewiring.'] },
    { icon: 'clock', title: 'Alerts your team to emergencies', text: 'Messages about leaks, power cuts and other emergencies are marked as urgent and sent to the person on call.', asks: ['Water is coming through the ceiling!', 'We have no power.'] },
  ],
  answers: [['Do you cover Milton?', 'globe', 'Areas page'], ['How much is a boiler service?', 'globe', 'Prices page'], ['Are you open on Sundays?', 'globe', 'Your website'], ['What should I do before you come?', 'book', 'Help center'], ['Do you guarantee your work?', 'file', 'Terms']],
  team: [['clock', 'Booking the visit', "Magpie collects the details, and your team confirms the time."], ['dollar', 'Quotes', 'Any job without a fixed price goes to you.'], ['bolt', 'Emergencies', 'These go straight to a person and are marked as urgent.'], ['heart', 'Complaints', 'You get the chat and can reply yourself.']],
  stories: [
    {
      tab: 'New job',
      customer: ['Marco Silva', 'whatsapp'],
      q: "Can you fit a new kitchen tap? I'm at 14 Mill Lane, free any morning.",
      look: ['list', 'globe'],
      seen: 'The procedure you wrote says what to ask, and who confirms the visit.',
      screen: procedureCard({ title: 'New job', when: "Someone asks for a visit or a quote.", steps: [["say","Ask what needs doing"],["say","Ask for the address and a good time"],["hand","Tell them someone will confirm",{"team":"Bookings"}]] }),
      facts: ['14 Mill Lane is in your area', 'Mornings suit Marco'],
      a: "Yes, we can. I've passed your details to our bookings team, and they'll confirm a time here.",
      person: { name: 'Rosa Lind', team: 'Bookings', why: 'The address, the job and the free times are already in the summary.', note: 'Fit a new kitchen tap, already bought. 14 Mill Lane, Milton. Free any morning this week.', reply: 'Hi Marco, we can come on Thursday at 9. Does that work for you?' },
    },
    {
      tab: 'Price question',
      customer: ['Lena Fischer', 'chat'],
      q: 'Do you cover Milton? I need a boiler service.',
      look: ['globe'],
      seen: 'Your areas page lists Milton, and your prices page has the cost.',
      screen: pageCard({ url: "fernbrookhome.example/prices", label: "Website", title: "What a visit costs", paras: ["A boiler service is <span class=\"ui-mark\">$120 and takes about an hour</span>."] }),
      facts: ['Milton is in your area', 'A boiler service is $120', 'It takes about an hour'],
      a: 'Yes, we cover Milton. A boiler service is $120 and takes about an hour.',
    },
    {
      tab: 'Water leak',
      customer: ['Owen Clarke', 'sms'],
      q: 'Water is coming through the kitchen ceiling!',
      asked: '"Water" and "ceiling" are on your list of emergencies, so Magpie marks the chat as urgent.',
      a: "I'm getting our team now. If you can, turn off the main water valve, usually under the kitchen sink.",
      person: { name: 'Tom Reyes', team: 'Emergencies', why: 'Tom is on call today, and the chat is marked as urgent.', note: 'Active leak through the kitchen ceiling. Owen was told how to turn off the water. Marked as urgent.', reply: "Hi Owen, it's Tom. What's your address? I'll check who is closest." },
    },
  ],
  body: [
    beforeTheyBuy({
      title: 'Collect the details <em>of a new job</em>',
      lead: "Magpie asks what the job is, where it is and when suits the customer. It sends you those details in a short note, so you have what you need when you call back.",
      ticks: [
        '<b>What the job is,</b> in the customer\'s own words',
        '<b>Where it is,</b> and if you cover that area',
        '<b>When suits them,</b> ready for your team to confirm',
      ],
      visual: stage({
        content: pair(
          procedureCard({ title: 'New job', when: 'Someone asks for a visit or a quote.', steps: [['say', 'Ask what needs doing'], ['say', 'Ask for the address and a good time'], ['hand', 'Tell them someone will confirm the visit', { team: 'Bookings' }]] }),
          handoffCard({ team: 'Bookings', text: 'New kitchen tap, already bought. 14 Mill Lane, Milton. Free any morning this week.', assignee: 'Rosa Lind', color: '#2b8a3e' }),
        ),
      }),
    }),
    split({
      title: 'Answer questions about prices and areas <em>from your website</em>',
      lead: "Magpie only says what's on your website or in the files you give it. If you don't publish a price, it offers a quote from your team instead of guessing.",
      ticks: [
        '<b>Areas</b> you cover, and the ones you don\'t',
        '<b>Call-out fees</b> and fixed prices',
        '<b>What\'s included,</b> and how to get ready for a visit',
      ],
      visual: stage({
        tone: 'mint',
        content: pageCard({ url: 'fernbrookhome.example/prices', label: 'Prices', title: 'What a visit costs', paras: ['A boiler service is <span class="ui-mark">$120 and takes about an hour</span>.', 'For anything else, we send a quote before we start.'] }),
      }),
    }),
    scene({
      tone: 'gray',
      title: 'Send emergencies <em>to a person right away</em>',
      lead: 'You choose the words that mean an emergency, such as "leak" or "no power". When a customer uses one, Magpie marks the chat as urgent and sends it to the right team.',
      screen: leak,
      items: [
        ['Marked as urgent', 'So it sits at the top of the list.'],
        ['A safe first step', 'From your own safety page.'],
        ['The right team', 'Like whoever is on call today.'],
      ],
    }),
  ],
  faqTitle: 'Questions from <em>home service teams</em>',
  faqItems: [
    ['Can Magpie book the visit?', "Not yet. It collects the details and hands them to your team to confirm. If you use a booking page, it can share the link."],
    ['Can it give a quote?', 'It can share the fixed prices on your site. Anything that needs a look goes to your team.'],
    ['Does it answer phone calls?', 'Yes. The <a href="/voice/">voice agent</a> is part of every plan. It answers questions, takes messages and puts urgent calls through to the person you choose.'],
    ['We\'re only three people. Is it worth it?', 'It can be, because small teams have nobody spare to answer messages. The first 14 days are free, with no card, so you can try it for a week and see.'],
  ],
  close: { title: 'Try Magpie <em>with your own website</em>', lead: 'Add your website, ask Magpie what a new customer would ask, and check its answers before customers see them.' },
});
