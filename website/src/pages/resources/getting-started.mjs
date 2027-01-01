import { LINKS } from '../../layout.mjs';
import { cta, faq, hero, links, split, stage } from '../../sections.mjs';
import * as V from '../../visuals.mjs';
import * as F from '../features/_visuals.mjs';
import * as A from '../product/_agent-visuals.mjs';

export default {
  path: '/getting-started/',
  title: 'Getting started',
  description: 'Set up MagpieReply step by step: add your website, test the answers, put the chat on your site, start in Draft mode and turn on Auto when it is ready.',
  sections: [
    hero({
      layout: 'split',
      crumbs: [['Home', '/'], ['Resources'], ['Getting started']],
      title: 'Get started <em>with MagpieReply</em>',
      lead: "By the end of this page, you'll know how to go from your website address to an AI agent that answers your customers. You can go at your own pace, because nothing reaches a customer until you say so.",
      ctas: [['Get started', LINKS.SIGNUP], ['Try the live demo', LINKS.DEMO, 'link']],
      visual: stage({ tone: 'feathers', content: V.knowledge() }),
    }),
    split({
      id: 'website',
      title: '1. Add <em>your website</em>',
      lead: 'Open AI Agent, type your website address and press Set up my agent. Magpie reads your pages, finds answers and drafts its own setup. It takes a few minutes, and you can leave the page while it works.',
      ticks: [
        '<b>Add more if you have it,</b> like files or a help center, so Magpie has more to answer from',
        "<b>Look at its questions.</b> Magpie asks about things it couldn't find, and you can skip any of them",
        '<b>Ask for changes</b> in your own words, such as "sound a little warmer"',
      ],
      visual: stage({ tone: 'mint', content: F.websites() }),
      link: ['How to train a chatbot on your website', '/blog/how-to-train-an-ai-chatbot-on-your-website/'],
    }),
    split({
      id: 'test',
      flip: true,
      title: '2. Test the answers <em>before customers see them</em>',
      lead: "Ask the questions your customers really ask. It helps to copy a few from old emails, because people rarely word things the way your help pages do. When an answer is off, fix the content behind it, and the next answer gets better too.",
      ticks: [
        '<b>Playground</b> is for trying a chat yourself',
        '<b>Tests</b> keeps your questions and the answers you expect, so you can run them again after each change',
      ],
      visual: stage({ content: A.questionsCard({ rows: [['Do you ship to Canada?', true], ['Can I return an opened bag?', true], ['Do you sell gift cards?', false], ['How do I pause my subscription?', true]] }) }),
      link: ['How to test a chatbot before it goes live', '/blog/how-to-test-an-ai-chatbot-before-it-goes-live/'],
    }),
    split({
      id: 'install',
      title: '3. Put the chat <em>on your site</em>',
      lead: "Copy one short piece of code and paste it on every page, right before the closing &lt;/body&gt; tag. If that sounds technical, don't worry. The setup guide has steps for Shopify, WordPress, Webflow and Wix, and you can also send the code to whoever looks after your site.",
      visual: stage({ tone: 'mint', content: A.installCard() }),
      link: ['How to add a chatbot to your website', '/blog/how-to-add-an-ai-chatbot-to-your-website/'],
    }),
    split({
      id: 'draft',
      flip: true,
      title: '4. Start in <em>Draft mode</em>',
      lead: 'In Draft mode, Magpie writes each reply and a person on your team sends it. This is a calm way to begin, since you see how Magpie answers real customers while your team still has the last word.',
      ticks: [
        '<b>Start with one channel,</b> so there is less to watch at first',
        '<b>Edit drafts freely.</b> If you keep fixing the same thing, that content probably needs an update',
      ],
      visual: stage({ content: V.draft({ text: 'Yes, we ship to Canada. Standard shipping is $14 and takes 5 to 10 business days.', sources: [{ name: 'Shipping to Canada' }] }) }),
      link: ['How Draft and Auto work', '/features/draft-and-auto/'],
    }),
    split({
      id: 'auto',
      title: '5. Turn on Auto <em>when Magpie is ready</em>',
      lead: "In Auto, Magpie sends replies on its own when they pass its checks, and passes the rest to your team. Before you can turn it on, Magpie has to pass a test of at least 10 answers, and 9 in 10 need to be right. You can test it on your past conversations, which is called a replay test, or on questions you write yourself. Either way, you can read every answer.",
      ticks: [
        '<b>Auto opens up</b> when at least 90% of 10 or more replies pass, in a test from the last 30 days',
        '<b>Each channel has its own mode,</b> so chat can be on Auto while email stays in Draft',
        '<b>You can switch back</b> to Draft or Off at any time',
      ],
      visual: stage({ tone: 'mint', content: V.replay() }),
      link: ['How replay tests work', '/features/tests-and-traces/'],
    }),
    links({
      title: 'Guides for <em>the next step</em>',
      items: [
        { href: '/blog/how-to-write-instructions-for-an-ai-support-agent/', icon: 'pen', title: 'Write good instructions', text: 'How to tell your agent what to say, and when to ask for help.', cta: 'Read the guide' },
        { href: '/blog/how-to-train-an-ai-agent-on-your-help-center/', icon: 'book', title: 'Train on your help center', text: 'Get your articles ready, so the answers come out clear.', cta: 'Read the guide' },
        { href: '/blog/how-to-stop-ai-chatbots-from-making-things-up/', icon: 'shield', title: 'Stop made-up answers', text: 'Why AI invents things, and what you can do about it.', cta: 'Read the guide' },
      ],
    }),
    faq({
      title: 'Questions about getting started',
      items: [
        ['Do I need to know how to code?', "No. You type a website address, answer a few questions and paste one piece of code. If your site is looked after by someone else, you can send them the code."],
        ['What if I have no past conversations?', 'Write at least 10 questions your customers ask, with the answers you'd expect, and test Magpie on those. You can also start in Draft mode. As your team sends replies, you build up the conversations that a replay test needs.'],
        ['How much content does Magpie need?', 'A website with clear pages about your prices, policies and products is usually a good start. Magpie can read up to 5 websites of 50 pages each, and 50 files of up to 20 MB.'],
        ["What happens when Magpie doesn't know?", "It passes the chat to your team with a short note, so your customer doesn't have to explain everything again."],
      ],
    }),
    cta({}),
  ],
};
