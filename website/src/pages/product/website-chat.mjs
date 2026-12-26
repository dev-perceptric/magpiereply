import { LINKS } from '../../layout.mjs';
import { cta, duo, faq, features, hero, links, pair, split, stage } from '../../sections.mjs';
import * as V from '../../visuals.mjs';
import { narrow } from '../use-cases/_visuals.mjs';
import * as A from './_agent-visuals.mjs';
import * as P from './_visuals.mjs';

export default {
  path: '/channels/website-chat/',
  title: 'Website chat',
  description: 'A chat box in your own colors where Magpie answers visitors from your content, day or night, and passes the chat to your team when a person is needed.',
  sections: [
    hero({
      layout: 'split',
      crumbs: [['Home', '/'], ['Product'], ['Channels', '/channels/'], ['Website chat']],
      title: 'Answer visitors <em>while they\'re still on the page.</em>',
      lead: 'People often leave when they can\'t find an answer. Magpie sits in the corner of your site, replies from your own content and brings in your team when someone needs a person.',
      ctas: [['Get started', LINKS.SIGNUP], ['Try the demo', LINKS.DEMO, 'link']],
      note: ['One snippet', 'Your colors', 'Any hour'],
      visual: stage({
        tone: 'feathers',
        content: duo(
          V.widget({ messages: [['in', 'Which one is best for cold brew?'], ['out', 'Try Harbor Dark. It\'s a coarse, chocolatey roast that holds up well over ice, and it\'s $17 a bag.'], ['in', 'Do you ship to Canada?'], ['out', 'We do. Canada Standard is $14 and takes 5 to 10 business days.']] }),
          narrow(V.sources([{ icon: 'globe', name: 'Harbor Dark', sub: 'Product page' }, { icon: 'book', name: 'Shipping to Canada', sub: 'Help center' }])),
        ),
      }),
    }),
    split({
      id: 'look',
      title: 'It looks like <em>part of your site</em>',
      lead: "Pick the color, write the greeting and choose which corner it sits in. Visitors see your name and your team's photos, so it feels like talking to your business.",
      ticks: [
        '<b>Your color, greeting</b> and position',
        '<b>Popular help articles</b> shown before anyone types',
        '<b>Business hours</b> with an away message, for when your team is offline',
      ],
      visual: stage({ tone: 'mint', content: pair(P.widgetSettings(), P.widgetArticles()) }),
    }),
    split({
      flip: true,
      id: 'before',
      title: 'Know who\'s writing <em>before you reply</em>',
      lead: 'Ask for a name and email first when you want leads you can follow up. Already have accounts on your site? Pass in the signed-in customer, and Magpie knows who it\'s helping.',
      ticks: [
        '<b>Your own questions</b> in the form, like company size',
        '<b>A signed identity check</b> for customers who are logged in',
        '<b>Replies by email</b> when a visitor leaves before your team answers',
      ],
      visual: stage({ content: A.beforeChat() }),
    }),
    split({
      id: 'install',
      title: 'Live on your site <em>in one paste</em>',
      lead: 'Copy one snippet into your site and the chat appears. Start Magpie in Draft, so your team reads its first replies before visitors do.',
      ticks: [
        '<b>Works on any site</b> where you can add a script',
        '<b>Inside your web app too,</b> for customers who are signed in',
        '<b>Off, Draft or Auto,</b> chosen for this channel alone',
      ],
      link: ['How Draft and Auto work', '/features/draft-and-auto/'],
      visual: stage({ tone: 'mint', content: pair(A.installCard(), V.draft({ text: 'Yes, Night Shift is our decaf. It\'s $18 a bag and roasted every week.', sources: [{ icon: 'globe', name: 'Night Shift Decaf' }] })) }),
    }),
    features({
      title: 'Small things <em>visitors notice</em>',
      items: [
        { icon: 'megaphone', title: 'A first hello', text: 'Start the chat yourself on the pages where people get stuck, like pricing.' },
        { icon: 'file', title: 'Photos and files', text: 'A visitor can send a picture of the problem, which often saves three messages.' },
        { icon: 'star', title: 'A quick rating', text: 'Ask how it went when the chat ends, and see the scores in Reports.' },
      ],
    }),
    links({
      title: 'More <em>channels</em>',
      items: [
        { href: '/channels/email/', icon: 'mail', title: 'Email', text: 'Your support address, shared with the team.' },
        { href: '/channels/messaging/', icon: 'phone', title: 'WhatsApp and social', text: 'Direct messages from the apps people already use.' },
        { href: '/channels/', icon: 'globe', title: 'All channels', text: 'The full list, plus the API for your own.' },
      ],
    }),
    faq({
      title: 'Questions about <em>website chat</em>',
      items: [
        ['Will it work with our website builder?', 'Yes, if it lets you add a script. Most do, usually under a setting called custom code or tracking code.'],
        ['What happens at night?', 'Magpie can keep answering. When a chat needs a person, it tells the visitor and leaves your team a note for the morning.'],
        ['Can we use the chat without the AI agent?', 'Yes. Leave Magpie off for this channel and your team answers every chat.'],
      ],
    }),
    cta({ title: 'Put an answer on <em>every page</em>', lead: 'Add the chat to your site and watch the first drafts come in.' }),
  ],
};
