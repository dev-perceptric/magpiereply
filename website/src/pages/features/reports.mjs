import { LINKS } from '../../layout.mjs';
import { bento, cta, faq, hero, links, pair, split, stage, stateTag } from '../../sections.mjs';
import * as V from '../../visuals.mjs';
import * as F from './_visuals.mjs';

const CTAS = [['Get started', LINKS.SIGNUP, 'dark'], ['Self-host for free', '/open-source/', 'line']];

export default {
  path: '/features/reports/',
  title: 'Reports',
  description: 'Live and historical support reports: first reply time, resolution time, volume, satisfaction, and what Magpie solved, by agent, inbox, team and label.',
  sections: [
    hero({
      layout: 'split',
      crumbs: [['Home', '/'], ['Product'], ['Platform'], ['Reports']],
      eyebrow: `Reports ${stateTag('live')}`,
      title: 'See how fast you reply, <em>and how it went.</em>',
      lead: 'Live views for right now, and reports for any date range, by agent, inbox, team and label. Plus what Magpie solved on its own.',
      ctas: CTAS,
      note: ['Open source', 'CSV download', 'Business hours aware'],
      visual: stage({ variant: 'blue', content: F.reportsApp(), pad: 32 }),
    }),
    split({
      id: 'live',
      eyebrow: '01 / Live view',
      title: "What's happening <em>right now</em>",
      lead: 'See open, unattended and unassigned conversations, and which teammates are online, busy or away.',
      ticks: [
        '<b>Open, unattended, unassigned</b> and pending',
        '<b>Agents</b> online, busy and offline',
        '<b>Conversation traffic</b> by hour and day',
        '<b>Updates</b> as it happens',
      ],
      visual: stage({ variant: 'warm', content: pair(F.liveView(), F.trafficHeatmap()) }),
    }),
    split({
      flip: true,
      id: 'history',
      eyebrow: '02 / Any date range',
      title: 'Reply times and <em>volume over time</em>',
      lead: 'Pick a date range and compare it with the one before. Every chart can be downloaded.',
      ticks: [
        '<b>First reply time</b> and resolution time',
        '<b>Conversations</b>, messages and resolutions',
        '<b>Busiest hours</b> of the week',
        '<b>Download any report</b> as a CSV file',
      ],
      visual: stage({ content: pair(F.rangeCompare(), V.reports()) }),
    }),
    bento({
      id: 'breakdowns',
      eyebrow: '03 / Breakdowns',
      title: 'By agent, inbox, team <em>and label</em>',
      lead: 'Find out which team is overloaded, which channel is busiest and which topics bring in the most questions, with satisfaction for each of them.',
      cards: [
        { span: 2, title: 'Each agent', text: 'Volume, reply times and satisfaction for every teammate.', visual: stage({ content: F.agentBoard(), pad: 20 }) },
        { span: 2, title: 'Each inbox and team', text: 'Which channel is busiest, and how fast each one gets a reply.', visual: stage({ variant: 'warm', content: F.inboxBreakdown(), pad: 20 }) },
        { span: 2, title: 'Each label', text: 'Labels like Billing or Bug show which topics bring in the most questions.', visual: stage({ content: F.labelBars(), pad: 20 }) },
      ],
    }),
    split({
      id: 'magpie',
      state: 'beta',
      eyebrow: '04 / Magpie',
      title: 'What Magpie solved <em>on its own</em>',
      lead: 'See drafts sent, edited and discarded, chats Magpie solved alone, and chats it handed off. Magpie\'s numbers appear on MagpieReply Cloud.',
      ticks: [
        '<b>Drafts</b> sent as written or edited',
        '<b>Solved by Magpie</b>, and reopened',
        '<b>Handed off</b>, and why',
        '<b>Spend</b> against your monthly cap',
      ],
      link: ['Tests and Traces', '/features/tests-and-traces/'],
      visual: stage({ variant: 'ink', content: pair(F.magpieReport(), F.spendCap()) }),
    }),
    links({
      title: 'More in <em>MagpieReply</em>',
      items: [
        { href: '/features/automations/', icon: 'route', title: 'Automations', text: 'Rules, macros and saved replies.' },
        { href: '/features/contacts/', icon: 'users', title: 'Contacts', text: 'Every customer and company, with history.' },
        { href: '/features/campaigns/', icon: 'megaphone', title: 'Campaigns', text: 'Start the conversation first.' },
      ],
    }),
    faq({
      title: 'Questions about <em>reports</em>',
      items: [
        ['Do reports respect our business hours?', 'Yes. Reply times can be counted only during the business hours you set for each inbox.'],
        ['Can we export the data?', 'Yes. Download reports as CSV files, or pull them from the API.'],
        ['Are reports in the open source version?', "Yes. Reports are part of the open source inbox. Magpie's numbers appear on MagpieReply Cloud."],
      ],
    }),
    cta({
      title: 'Know how your support <em>is doing</em>',
      lead: 'Start on our cloud, or run the open source inbox on your own servers.',
      ctas: [['Get started', LINKS.SIGNUP, 'light'], ['Self-host for free', '/open-source/', 'ghost']],
    }),
  ],
};
