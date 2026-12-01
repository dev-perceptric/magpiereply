import { LINKS } from '../../layout.mjs';
import { cta, duo, faq, hero, links, pair, photoBand, section, split, stage, stateTag } from '../../sections.mjs';
import * as V from '../../visuals.mjs';
import * as F from './_visuals.mjs';

const CTAS = [['Get started', LINKS.SIGNUP, 'dark'], ['Self-host for free', '/open-source/', 'line']];

const ratedThread = V.app({
  layout: 'two',
  minHeight: 1,
  cols: [V.thread({
    name: 'Conversation #2381',
    ch: 'chat',
    badges: [V.pill('Resolved', 'green')],
    messages: [
      V.msgIn("My grinder order says delivered but it isn't here.", 'Ana Souza · Website chat'),
      V.msgOut("Sorry about that, Ana. I've sent a new one by express, it ships today.", 'Sam Ortiz'),
      V.sys('Conversation resolved by Sam Ortiz'),
      V.sys('Rated 5 of 5 · "Sam sorted it in two minutes, thank you!"'),
    ],
  })],
});

const seeTicks = [
  ['Score over time', 'Your satisfaction score for any date range.'],
  ['Response rate', 'How many customers answered the survey.'],
  ['By agent, inbox and team', 'Find where it goes well, and where it doesn\'t.'],
  ['Every comment', 'Each one linked to its conversation.'],
];

export default {
  path: '/features/surveys/',
  title: 'Satisfaction surveys',
  description: 'Ask customers to rate the conversation when it ends, with a comment, and see the scores by agent, inbox and team.',
  sections: [
    hero({
      layout: 'split',
      crumbs: [['Home', '/'], ['Product'], ['Platform'], ['Surveys']],
      eyebrow: `Surveys ${stateTag('live')}`,
      title: 'Ask customers <em>how it went.</em>',
      lead: 'When a conversation is resolved, customers get a quick rating and a comment box. You see the scores by agent, inbox and team.',
      ctas: CTAS,
      note: ['Open source', 'On for each inbox', 'Every comment kept'],
      visual: stage({ variant: 'blue', content: pair(F.surveyWidget(), V.survey()) }),
    }),
    split({
      id: 'ask',
      eyebrow: '01 / Ask',
      title: 'Sent when the <em>conversation ends</em>',
      lead: "Turn on surveys for an inbox and customers are asked to rate the conversation once it's resolved.",
      ticks: [
        '<b>On for each inbox</b> you choose',
        '<b>Shown in the chat widget</b>',
        '<b>A link</b> for other channels',
        '<b>Only once</b> per conversation',
      ],
      visual: stage({ variant: 'warm', content: duo(F.surveyLink(), F.surveySettings()) }),
    }),
    split({
      flip: true,
      id: 'rate',
      eyebrow: '02 / Rate',
      title: 'A score and <em>a comment</em>',
      lead: 'Customers pick a rating and can add a comment in their own words. It takes a few seconds, and it is saved on the conversation.',
      ticks: [
        '<b>A rating</b> from 1 to 5',
        '<b>An optional comment</b>',
        '<b>Takes a few seconds</b>',
        '<b>Saved</b> on the conversation',
      ],
      visual: stage({ content: pair(F.rating(), ratedThread) }),
    }),
    section({
      id: 'see',
      eyebrow: '03 / See',
      title: 'Scores by agent, <em>inbox and team</em>',
      lead: 'The satisfaction report shows your score, how many customers answered and every comment.',
      inner: `<div class="rv">${stage({ content: `<div style="width:100%;max-width:760px;margin:0 auto">${F.csatReport()}</div>`, pad: 40 })}</div><div class="grid3 grid4 rv" style="margin-top:28px">${seeTicks.map(([title, text]) => `<div><h4>${title}</h4><p>${text}</p></div>`).join('')}</div>`,
    }),
    photoBand({
      photo: 'shoppers',
      alt: 'Shoppers walking past a row of stores',
      eyebrow: '04 / Act',
      title: 'Follow up on <em>the low ones</em>',
      lead: 'See every low rating in the report, jump to the conversation behind it and reach back out with a reply or a note. Low scores also show which topics need better articles.',
      floats: [{ html: F.lowRatings(), style: 'right:6%;bottom:8%' }],
    }),
    links({
      title: 'More in <em>MagpieReply</em>',
      items: [
        { href: '/features/reports/', icon: 'chart', title: 'Reports', text: 'Reply times, volume and satisfaction.' },
        { href: '/features/automations/', icon: 'route', title: 'Automations', text: 'Rules, macros and saved replies.' },
        { href: '/features/contacts/', icon: 'users', title: 'Contacts', text: 'Every customer and company, with history.' },
      ],
    }),
    faq({
      title: 'Questions about <em>surveys</em>',
      items: [
        ['Do surveys go out after Magpie solves a chat?', 'Yes. Any resolved conversation can get a survey, whoever answered it.'],
        ['Can we turn surveys off for one inbox?', 'Yes. Surveys are set for each inbox.'],
        ['Are surveys in the open source version?', 'Yes. Surveys and the satisfaction report are part of the open source inbox.'],
      ],
    }),
    cta({
      title: 'Hear it from <em>your customers</em>',
      lead: 'Start on our cloud, or run the open source inbox on your own servers.',
      ctas: [['Get started', LINKS.SIGNUP, 'light'], ['Self-host for free', '/open-source/', 'ghost']],
    }),
  ],
};
