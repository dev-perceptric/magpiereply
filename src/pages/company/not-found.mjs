import { hero, links } from '../../sections.mjs';

export default {
  path: '/404',
  noindex: true,
  title: 'Page not found',
  description: 'This page could not be found.',
  sections: [
    hero({
      eyebrow: '404',
      title: 'This page <em>flew off.</em>',
      lead: 'The link may be old, or the page moved. Try one of these instead.',
      ctas: [['Go home', '/', 'dark'], ['Meet Magpie', '/ai-agent/', 'line']],
    }),
    links({
      items: [
        { href: '/ai-agent/', icon: 'sparkle', title: 'Magpie', text: 'The AI agent that answers, checks its facts and hands off.', cta: 'Meet Magpie' },
        { href: '/inbox/', icon: 'inbox', title: 'Shared inbox', text: 'Every channel in one inbox for your whole team.', cta: 'See the inbox' },
        { href: '/pricing/', icon: 'dollar', title: 'Pricing', text: 'A free self-hosted inbox, and cloud plans with Magpie from $49 a month.', cta: 'See pricing' },
        { href: '/help-center/', icon: 'book', title: 'Help center', text: 'Articles your customers and Magpie both read.', cta: 'See the help center' },
        { href: '/integrations/', icon: 'plug', title: 'Integrations', text: 'Connect Stripe and Linear in one click. Magpie only reads.', cta: 'See integrations' },
        { href: '/open-source/', icon: 'code', title: 'Open source', text: 'Run the MIT licensed inbox on your own servers.', cta: 'Self-hosting guide' },
      ],
    }),
  ],
};
