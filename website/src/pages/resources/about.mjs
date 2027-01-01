import { LINKS } from '../../layout.mjs';
import { cta, features, hero, links, split, stage } from '../../sections.mjs';
import * as V from '../../visuals.mjs';

export default {
  path: '/about/',
  title: 'About MagpieReply',
  description: 'MagpieReply is a shared inbox with an AI agent that checks each reply against your own content before it goes out. Here is what we make, and why.',
  sections: [
    hero({
      crumbs: [['Home', '/'], ['Resources'], ['About']],
      title: 'Support your customers <em>can trust</em>',
      lead: 'MagpieReply brings your customer messages into one inbox, with an AI agent called Magpie that helps your team answer them. Every reply it writes is checked against your own content first.',
      ctas: [['Meet Magpie', '/ai-agent/'], ['Talk to us', '/contact/', 'link']],
    }),
    split({
      id: 'why',
      title: 'Why every reply <em>gets checked</em>',
      lead: "AI can write a friendly, confident answer that's wrong. For a customer, a wrong refund rule or delivery date is worse than a short wait, and your team is the one who has to fix it. So Magpie matches each claim in a reply to your content before it sends.",
      ticks: [
        '<b>A claim it can find</b> comes with the page or article behind it',
        "<b>When the check finds a problem,</b> the reply waits for a person. AI can still miss things, so Draft mode lets your team read each one first",
      ],
      visual: stage({ tone: 'feathers', content: V.factCheck({ claims: [['Returns are free within 30 days', true], ['Refunds take 5 business days', true], ['Return shipping is free worldwide', false]], passed: false }) }),
      link: ['How the fact check works', '/features/fact-check/'],
    }),
    features({
      title: 'What guides <em>our choices</em>',
      cols: 2,
      items: [
        { icon: 'users', title: 'People have the last word', text: 'Magpie starts in Draft mode, where your team sends every reply. It answers on its own only after it passes a test, and only where you turn it on.' },
        { icon: 'eye', title: 'You can see why', text: 'Each reply shows its sources, and a trace lists the steps Magpie took. When something looks odd, you can find out where it came from.' },
        { icon: 'hand', title: 'It asks when it is unsure', text: 'Magpie passes a chat to your team when it has no good answer, with a note about what the customer needs.' },
        { icon: 'lock', title: 'Customer data is handled with care', text: "Private details like card numbers are hidden before a message reaches the AI, and each team's data is kept apart." },
      ],
    }),
    split({
      id: 'inbox',
      flip: true,
      title: 'An inbox <em>your whole team shares</em>',
      lead: "Plenty of conversations still need a person, so the inbox matters as much as the AI. Website chat, email, WhatsApp and social messages arrive in one place, and Magpie's drafts sit right beside them.",
      visual: stage({ tone: 'mint', content: V.channelsGrid() }),
      link: ['See the shared inbox', '/inbox/'],
    }),
    links({
      title: 'Look <em>a little closer</em>',
      items: [
        { href: '/security/', icon: 'shield', title: 'Security', text: "How your customers' data is protected.", cta: 'Read about security' },
        { href: '/pricing/', icon: 'dollar', title: 'Pricing', text: "What's in each plan, and what it costs.", cta: 'See pricing' },
        { href: '/changelog/', icon: 'sparkle', title: "What's new", text: 'The updates that arrived most recently.', cta: 'See the updates' },
      ],
    }),
    cta({ ctas: [['Get started', LINKS.SIGNUP], ['Talk to us', '/contact/', 'link']] }),
  ],
};
