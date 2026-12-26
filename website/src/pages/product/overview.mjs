import { flow } from '../../flow.mjs';
import { LINKS } from '../../layout.mjs';
import { cta, faq, hero, links, pair, split, stage, steps } from '../../sections.mjs';
import * as V from '../../visuals.mjs';
import { SUPPORT_STORIES } from '../use-cases/_stories.mjs';
import { knowledgeCard } from '../use-cases/_visuals.mjs';
import * as A from './_agent-visuals.mjs';

const CTAS = [['Get started', LINKS.SIGNUP], ['Try the demo', LINKS.DEMO, 'link']];

export default {
  path: '/product/',
  title: 'Product overview',
  description: 'Build an AI agent from the content you already have, test it, turn it on for your channels, and work beside it in one shared inbox.',
  sections: [
    hero({
      crumbs: [['Home', '/'], ['Product'], ['Product overview']],
      title: 'An AI agent and a shared inbox <em>for sales and support</em>',
      lead: "MagpieReply is two things in one: a place to train and test your AI agent, and the inbox where your team picks up when a person is needed. So nothing gets lost between the two.",
      ctas: CTAS,
      visual: stage({ tone: 'feathers', content: V.inboxWithDraft(), pad: 48 }),
    }),
    flow({ stories: SUPPORT_STORIES }),
    steps({
      id: 'how',
      cols: 2,
      title: 'How to set up <em>your AI agent</em>',
      lead: 'You stay in charge at every step, because nothing reaches customers until you publish it.',
      items: [
        { title: 'Train', text: 'Point Magpie at your website, help center and files. It reads them and drafts its own setup, then asks you about the few things it couldn\'t find.', visual: knowledgeCard({ rows: [['globe', 'tidewellcoffee.com', '38 pages', 'Read daily'], ['book', 'Help center', '45 articles', 'Synced'], ['file', 'wholesale-terms.pdf', '12 pages', 'Ready']] }) },
        { title: 'Test', text: 'Ask it the questions your customers ask. You can chat with your draft next to the live version, so you see what a change does before anyone else does.', visual: A.questionsCard({ rows: [['Do you ship to Canada?', true], ['Which coffee is decaf?', true], ['Can I skip a delivery?', true]] }) },
        { title: 'Turn it on', text: 'Choose Off, Draft or Auto for each channel. Draft is a good place to start, because Magpie writes and a person presses Send.', visual: V.modes({ active: 'draft' }) },
        { title: 'Improve', text: 'Open any reply to see what Magpie read, what it checked and what it cost. When something looks off, you know which page to fix.', visual: V.trace() },
      ],
    }),
    split({
      id: 'setup',
      state: 'beta',
      title: 'Magpie drafts <em>its own setup</em>',
      lead: "You don't have to write a long prompt. Magpie reads your content and drafts its own tone, answers and steps, and you review what it wrote.",
      ticks: [
        '<b>It drafts</b> the answers, rules and steps it needs',
        "<b>It asks you</b> when your content doesn't say, or says two things",
        '<b>You keep, edit or drop</b> what it suggests',
        '<b>You publish</b> when it sounds right',
      ],
      visual: stage({
        tone: 'mint',
        content: A.reviewCard({ changes: [['New', 'Shipping to Canada', 'Canada Standard is $14 and takes 5 to 10 business days.'], ['New', 'Wholesale questions', 'Ask how many cups a day they serve, then hand off to the Sales team.']] }),
      }),
    }),
    split({
      flip: true,
      id: 'together',
      title: 'Work with Magpie <em>in the same conversation</em>',
      lead: 'When Magpie hands over, the whole chat is already in front of your teammate, with a short note on what the customer needs. Nobody has to ask twice.',
      ticks: [
        '<b>Every channel</b> in one shared list',
        "<b>Magpie's draft</b> beside the chat, with its sources",
        '<b>Handoffs go to the right team,</b> like Sales or Billing',
        '<b>Contacts, notes and history</b> a click away',
      ],
      link: ['See the shared inbox', '/inbox/'],
      visual: stage({ content: pair(V.handoffNote(), V.contact()) }),
    }),
    links({
      title: "What's included <em>in MagpieReply</em>",
      lead: 'Start with the parts you need today. The rest is there when you grow into it.',
      items: [
        { href: '/ai-agent/', icon: 'sparkle', title: 'AI agent', text: 'Magpie answers from your content and hands off when it should.' },
        { href: '/features/procedures/', icon: 'list', title: 'Procedures', text: 'Write the steps for a task once, and Magpie follows them.' },
        { href: '/features/fact-check/', icon: 'shield', title: 'Fact check', text: 'Every claim in a reply is matched to one of your sources.' },
        { href: '/features/tests-and-traces/', icon: 'flask', title: 'Tests and Traces', text: 'Try past chats again, and see each step behind a reply.' },
        { href: '/inbox/', icon: 'inbox', title: 'Shared inbox', text: 'Chat, email and messages in one list for the whole team.' },
        { href: '/help-center/', icon: 'book', title: 'Help center', text: 'Articles on your own domain that Magpie reads too.' },
        { href: '/features/contacts/', icon: 'users', title: 'Contacts', text: 'Who wrote, where they work and what they asked before.' },
        { href: '/features/automations/', icon: 'route', title: 'Automations', text: 'Rules that sort, assign and label new conversations.' },
        { href: '/features/reports/', icon: 'chart', title: 'Reports', text: 'Reply times, busy hours and what Magpie took care of.' },
      ],
    }),
    faq({
      title: 'Questions about <em>MagpieReply</em>',
      items: [
        ['Do we have to use both the agent and the inbox?', "No. The inbox works on its own, and you can turn Magpie on for one channel whenever you're ready."],
        ['How long does setup take?', "It depends on how much content you have. Magpie writes the first draft of its setup from pages you already have, so most of your time goes into reviewing and testing it."],
        ['Do we need a developer?', 'For most teams, no. Website chat needs one snippet pasted into your site, and the rest is done in the dashboard.'],
        ['What can Magpie change in our other apps?', "Nothing today. It reads from Stripe and Linear to answer a question, and it can't edit a record, take a payment or send a refund."],
      ],
    }),
    cta({ title: 'Try Magpie <em>with your own content</em>', lead: 'Add your website and ask Magpie the question your customers ask most.' }),
  ],
};
