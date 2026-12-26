import { features, pair, split, stage } from '../../sections.mjs';
import * as V from '../../visuals.mjs';
import { procedureCard } from '../product/_agent-visuals.mjs';
import { beforeTheyBuy, scene, useCasePage } from './_shared.mjs';
import { chatWidget, handoffCard, inboxScene, pageCard } from './_visuals.mjs';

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
  title: 'For home services',
  description: 'Magpie answers questions about areas, prices and opening hours for plumbers, electricians, cleaners and other home services, and passes jobs to your team with the details.',
  crumb: 'Home services',
  heroCopy: {
    title: 'Answer the next job <em>while you\'re on this one.</em>',
    lead: "When your hands are full, messages wait, and people try the next name on the list. Magpie answers the simple questions right away and collects the details of the job for you.",
    note: ['Answers while you work', 'Job details collected', 'Urgent ones go to a person'],
    visual: stage({
      tone: 'gray',
      content: pair(
        chatWidget({ ...FERNBROOK, messages: [['c', 'Do you cover Milton? I need a boiler service.'], ['m', 'Yes, we cover Milton. A boiler service is $120 and takes about an hour. Would you like our team to find you a time?', 'Magpie · Fact check passed']] }),
        V.sources([{ icon: 'globe', name: 'Areas we cover', sub: 'fernbrookhome.example', tag: 'Page' }, { icon: 'globe', name: 'Prices', sub: 'fernbrookhome.example', tag: 'Page' }]),
      ),
    }),
  },
  body: [
    beforeTheyBuy({
      title: 'Turn a quick question <em>into a job</em>',
      lead: "Magpie asks what you'd ask: what's wrong, where they live and when suits them. Then it hands you a tidy note, so you can call back once and book it.",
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
      title: 'Prices, areas and hours, <em>from your own site</em>',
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
      title: 'A burst pipe <em>goes straight to a person</em>',
      lead: 'Some messages can\'t wait for a chat. Tell Magpie which words mean trouble, and it alerts the right team at once.',
      screen: leak,
      items: [
        ['Marked as urgent', 'So it sits at the top of the list.'],
        ['One calm first step', 'From your own safety page.'],
        ['The right team', 'Like whoever is on call today.'],
      ],
    }),
    features({
      title: 'Handy for <em>a team on the road</em>',
      items: [
        { icon: 'phone', title: 'Works on your phone', text: 'Open the inbox in your browser between jobs and reply from there.' },
        { icon: 'clock', title: 'Hours for each channel', text: 'Set an away message for evenings, and let Magpie answer in between.' },
        { icon: 'star', title: 'Ask how it went', text: 'Send a short rating question when the chat ends.' },
      ],
    }),
  ],
  relatedKeys: ['sales', 'support', 'telecom'],
  faqTitle: 'Questions from <em>home service teams</em>',
  faqItems: [
    ['Can Magpie book the visit?', "Not yet. It collects the details and hands them to your team to confirm. If you use a booking page, it can share the link."],
    ['Can it give a quote?', 'It can share the fixed prices on your site. Anything that needs a look goes to your team.'],
    ['Does it answer phone calls?', 'No. It answers chat, email, WhatsApp and the other messaging apps.'],
    ['We\'re only three people. Is it worth it?', 'It can be, because small teams have nobody spare to answer messages. Magpie is free during early access, so you can try it for a week and see.'],
  ],
  close: { title: 'Stop losing jobs <em>to slow replies</em>', lead: 'Add your website and ask Magpie what a new customer would ask.' },
});
