import { callCard } from '../../call.mjs';
import { LINKS } from '../../layout.mjs';
import { cta, faq, features, hero, links, pair, split, stage } from '../../sections.mjs';
import * as V from '../../visuals.mjs';
import { icon } from '../../kit.mjs';

const CTAS = [['Get started', LINKS.SIGNUP], ['See the chat agent', '/ai-agent/', 'link']];
const line = (name, title, sub, right = '') => `<div><span class="ico">${icon(name)}</span><div><b>${title}</b><small>${sub}</small></div>${right ? `<span class="r">${right}</span>` : ''}</div>`;
const card = (title, iconName, rows, right = '') => V.card({ title, iconName, right, body: `<div class="ui-lines">${rows.join('')}</div>` });

const callInInbox = V.app({
  layout: 'two',
  minHeight: 0,
  cols: [V.thread({
    name: 'Owen Clarke',
    ch: 'phone',
    badges: [V.pill('Needs a person', 'amber')],
    messages: [
      V.note('Owen has no heating since this morning, at 14 Mill Lane. Wants a visit today. Passed to Tom Reyes. The recording is linked here.', 'Summary for your team'),
      V.msgIn('My boiler stopped this morning. Can someone come today?', 'Owen'),
      V.msgOut("I'm sorry to hear that. What's your address? I'll pass it to the person on call.", 'June, voice agent'),
      V.msgIn("It's 14 Mill Lane.", 'Owen'),
    ],
  })],
});

const voiceSetup = card('Voice', 'wave', [
  line('user', 'June', 'Warm, American English', V.pill('Selected', 'green')),
  line('user', 'Arthur', 'Calm, British English', '<span class="ui-btn">Listen</span>'),
  line('user', 'Sofía', 'Friendly, Mexican Spanish', '<span class="ui-btn">Listen</span>'),
]);
const testCall = card('Test call', 'call', [
  line('mic', 'Talk to your draft', 'Up to 5 minutes for each test', '<span class="ui-btn dark">Start</span>'),
  line('check', 'Publish', 'Callers get this version after you publish', V.pill('Draft', 'blue')),
]);
const transfers = card('Transfers', 'hand', [
  line('wrench', 'Tom Reyes', 'Heating is off, or there is a leak', V.pill('On', 'green')),
  line('dollar', 'Billing', 'Questions about an invoice', V.pill('On', 'green')),
  line('users', 'Front desk', 'Anyone who asks for a person', V.pill('On', 'green')),
]);
const checks = card('Before an account lookup', 'shield', [
  line('mail', '6-digit code sent', 'To the email on the account', V.pill('Sent', 'green')),
  line('check', 'The caller reads it back', '4 8 1 9 0 3', V.pill('Correct', 'green')),
  line('card', 'Charges for this caller', 'Read only, from Stripe', V.pill('Open', 'green')),
]);
const training = card('Question it could not answer', 'search', [
  line('call', 'Do you service heat pumps?', 'Asked on a call today'),
  line('pen', 'Yes, for homes in Milton and Eastfield', 'Your answer', '<span class="ui-btn dark">Save</span>'),
]);

export default {
  path: '/voice/',
  title: 'Voice agent',
  description: 'An AI voice agent that answers your phone, takes messages and passes callers to the right person. Every call lands in your inbox with a summary. Included in every plan.',
  sections: [
    hero({
      layout: 'split',
      crumbs: [['Home', '/'], ['Product'], ['Voice agent']],
      title: 'An AI agent that <em>answers your phone</em>',
      lead: 'Callers ask their question out loud and get an answer right away. When they need a person, the agent takes a message or puts them through.',
      ctas: CTAS,
      note: ['Included in every plan', 'Works at any hour', 'About 40 languages'],
      visual: stage({ tone: 'lilac', content: callCard() }),
    }),
    features({
      title: 'What it does <em>on a call</em>',
      items: [
        { icon: 'book', title: 'Answers questions', text: 'It uses the content and policies you give it, plus the answers your team has already saved.' },
        { icon: 'pen', title: 'Takes a message', text: "It asks who is calling and what they need, and reads phone numbers and emails back to check them." },
        { icon: 'hand', title: 'Puts callers through', text: 'You list the people and numbers, and say when each one should get the call.' },
        { icon: 'lock', title: 'Checks who is calling', text: 'Before it opens an account, it emails a 6-digit code and the caller reads it back.' },
        { icon: 'globe', title: "Speaks the caller's language", text: 'Pick up to 6 languages for each agent. It answers in the one the caller uses.' },
        { icon: 'x', title: 'Ends unwanted calls', text: 'It hangs up on robocalls and sales calls, so they take less of your time.' },
      ],
    }),
    split({
      id: 'inbox',
      title: 'Find every call <em>in your inbox</em>',
      lead: 'A finished call becomes a conversation, next to your chats and emails. Your team can read it in a minute and see what still needs doing.',
      ticks: ['<b>A short summary</b> of what the caller needed', '<b>What was said,</b> written out', '<b>A link to the recording</b>', '<b>Calls with a message stay open</b> until someone deals with them'],
      link: ['See the shared inbox', '/inbox/'],
      visual: stage({ tone: 'lilac', content: callInInbox }),
    }),
    split({
      flip: true,
      id: 'transfers',
      title: 'Pass urgent calls <em>to the right person</em>',
      lead: 'Write when each person should get a call, in plain words. The agent listens for that and puts the caller through.',
      ticks: ['<b>Different numbers</b> for different reasons', '<b>Account lookups</b> only after the caller proves who they are'],
      visual: stage({ content: pair(transfers, checks) }),
    }),
    split({
      id: 'setup',
      title: 'Start from <em>the chat agent you already have</em>',
      lead: "One button copies your chat agent's business summary, policies and procedures into a voice agent. From there you change each one on its own.",
      ticks: ['<b>Choose a voice,</b> its speed and its mood', '<b>Teach it to say names</b> and product words correctly', '<b>Call your draft</b> and listen before you publish'],
      visual: stage({ tone: 'mint', content: pair(voiceSetup, testCall) }),
    }),
    split({
      flip: true,
      id: 'improve',
      title: 'Teach it <em>what it missed</em>',
      lead: "When a caller asks something it can't answer, the question shows up in that call's conversation. Write the answer once, and it can use it on the next call.",
      link: ['How answers work', '/features/knowledge/'],
      visual: stage({ tone: 'lilac', content: training }),
    }),
    faq({
      items: [
        ['How do I get it?', "It's in every plan. Sign up, open AI Agent, Agents, and add a voice agent. Then connect a number, make a test call and publish."],
        ['How much does it cost?', 'It\'s part of every plan, from $49 a month. Each minute on the phone uses one credit, from the same credits as your chats. Starter has 300 a month, Growth has 1,000 and Business has 3,000. See <a href="/pricing/">pricing</a>.'],
        ['What happens when we run out of credits?', 'The agent still picks up. It takes messages and puts callers through to your team, and goes back to answering questions when you have credits again. A call already under way is never cut short.'],
        ['Can I keep my phone number?', 'You can connect a Twilio number, or get a new US number in the app. Outside the US, a Twilio number is the way to go for now.'],
        ['Do callers know the call may be recorded?', 'The agent says so at the start of the call by default. You can change the wording or switch it off, so please check the rules where your callers live.'],
        ['Is it the same agent as the one in chat?', 'They are separate, so each can have its own tone and procedures. They share your inbox, your customers, your connected apps and the answers your team has saved.'],
      ],
    }),
    links({
      title: 'More in <em>MagpieReply</em>',
      items: [
        { href: '/ai-agent/', icon: 'sparkle', title: 'AI agent for chat and email', text: 'Answers written questions, and checks each reply first.' },
        { href: '/inbox/', icon: 'inbox', title: 'Shared inbox', text: 'Chats, emails and calls in one list for your team.' },
        { href: '/industries/home-services/', icon: 'wrench', title: 'Home services', text: 'New jobs, prices and urgent problems.' },
      ],
    }),
    cta({ title: 'Try a voice agent <em>on your phone line</em>', lead: 'Set one up from the chat agent you already have, and call it yourself before any customer does.', ctas: CTAS, small: 'Free for 14 days. No card needed.', steps: [['wave', 'Set it up', 'Pick a voice and check what it knows about your business.'], ['mic', 'Make a test call', 'Ask what your callers usually ask. Test calls are free.'], ['call', 'Connect a number', 'Publish the agent, and it starts answering that number.']] }),
  ],
};
