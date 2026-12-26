import { LINKS } from '../../layout.mjs';
import { cta, faq, hero, links, pair, photoBand, split, stage, steps } from '../../sections.mjs';
import * as V from '../../visuals.mjs';
import * as F from './_visuals.mjs';

const CTAS = [['Get started', LINKS.SIGNUP], ['See pricing', '/pricing/', 'link']];

const macroResult = V.app({
  layout: 'two',
  minHeight: 1,
  cols: [V.thread({
    name: 'Maya Alvarez',
    ch: 'chat',
    badges: [V.pill('bug', 'blue')],
    messages: [
      V.msgIn('The export fails every time I pick more than 10k rows.', 'Maya Alvarez · Website chat'),
      V.note('Fails on exports over 10k rows. Repeats on Chrome and Safari.', 'Private note · Dana Kim'),
      V.sys('Macro "hand to engineering" ran 4 steps'),
      V.sys('Snoozed until tomorrow'),
    ],
  })],
});

export default {
  path: '/features/automations/',
  title: 'Automations',
  description: 'Rules that sort the inbox, macros that run several steps in one click, saved replies with a slash, and auto-assignment that shares the load.',
  sections: [
    hero({
      layout: 'split',
      crumbs: [['Home', '/'], ['Product'], ['Platform'], ['Automations']],
      state: 'live',
      title: 'Sort and assign conversations <em>automatically</em>',
      lead: 'Rules sort every new conversation. Macros run several steps in one click. Saved replies drop in with a slash.',
      ctas: CTAS,
      note: ['On every plan', 'No code', 'Webhooks'],
      visual: stage({ tone: 'feathers', content: pair(F.ruleBilling(), F.ruleResult()) }),
    }),
    steps({
      id: 'rules',
      title: 'Set up rules <em>for new messages</em>',
      lead: 'A rule starts on an event, checks conditions and runs actions. Set it once and it runs on every matching conversation.',
      items: [
        {
          title: 'When',
          text: 'A conversation is created, updated or gets a message.',
          visual: F.rulePart('when', ['Conversation created', 'Conversation updated', 'Message created']),
        },
        {
          title: 'If',
          text: 'Check the inbox, labels, words in the message, custom fields and more.',
          visual: F.rulePart('if', ['Message has "invoice"', 'Inbox is Email', 'Plan is Team']),
          tone: 'mint',
        },
        {
          title: 'Then',
          text: 'Assign, label, set priority, reply, snooze or resolve. Or send a webhook to your own tools.',
          visual: F.rulePart('then', ['Assign to Billing', 'Add label billing', 'Send webhook']),
        },
      ],
    }),
    split({
      flip: true,
      id: 'macros',
      title: 'Run several steps <em>with a macro</em>',
      lead: 'Save a set of steps as a macro and run it on any conversation. Share it with the team or keep it for yourself.',
      ticks: [
        '<b>Add labels</b>, assign and change priority',
        '<b>Send a message</b> or a private note',
        '<b>Snooze</b> or resolve',
        '<b>Team macros</b> or personal ones',
      ],
      visual: stage({ content: pair(F.macro(), macroResult) }),
    }),
    split({
      id: 'saved',
      title: 'Save replies <em>you use often</em>',
      lead: "Type a slash in the reply box and pick a saved reply. The customer's name and other details fill in by themselves.",
      ticks: [
        '<b>Type /</b> to search saved replies',
        '<b>Customer name and fields</b> filled in',
        '<b>Shared</b> across the team',
        '<b>Edit</b> before sending',
      ],
      visual: stage({ tone: 'mint', content: pair(F.cannedPicker(), F.cannedPreview()) }),
    }),
    photoBand({
      photo: 'team',
      alt: 'Three teammates laughing while they work at laptops',
      title: 'Share new chats evenly <em>across your team</em>',
      lead: 'Turn on auto-assignment for an inbox and new conversations go to the next available teammate, so nobody gets buried. Only people who are online get new chats, each inbox has its own team, and you can reassign any time.',
      screen: F.autoAssign(),
    }),
    links({
      title: 'More in <em>MagpieReply</em>',
      items: [
        { href: '/features/reports/', icon: 'chart', title: 'Reports', text: 'Reply times, volume and satisfaction.' },
        { href: '/features/contacts/', icon: 'users', title: 'Contacts', text: 'Every customer and company, with history.' },
        { href: '/features/campaigns/', icon: 'megaphone', title: 'Campaigns', text: 'Start the conversation first.' },
      ],
    }),
    faq({
      title: 'Questions about <em>automations</em>',
      items: [
        ['Do rules work with Magpie?', "Yes. Rules run first, so a chat can be labeled and sent to the right team, and Magpie's handoff goes to that team."],
        ['Can a rule call our own systems?', "Yes. A rule can send a webhook with the conversation's details."],
        ['Can conversations close on their own?', 'Yes. Turn on auto-resolve to close conversations after a period with no reply.'],
      ],
    }),
    cta({
      title: 'Set up your <em>first rule</em>',
      lead: 'Set your first rule in minutes. Rules, macros and webhooks come with the inbox on every plan.',
      ctas: [['Get started', LINKS.SIGNUP], ['Book a demo', LINKS.CONTACT, 'link']],
    }),
  ],
};
