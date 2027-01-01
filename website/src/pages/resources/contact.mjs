import { LINKS } from '../../layout.mjs';
import { cta, faq, hero, section } from '../../sections.mjs';
import { tile } from '../../kit.mjs';

const WAYS = [
  ['chat', 'Chat with us', 'Good for quick questions. Magpie answers first, and you can ask for a person whenever you like.', '<button class="btn" type="button" data-open-chat>Open the chat</button>'],
  ['mail', 'Send an email', 'Good for longer questions, or when you want to attach something. Screenshots help us a lot.', `<a class="btn" href="${LINKS.CONTACT}">hello@magpiereply.com</a>`],
  ['play', 'Ask for a demo', 'Tell us what your team does and which channels you use, so we can show you the parts that matter to you.', `<a class="btn" href="${LINKS.CONTACT}?subject=Demo%20request">Request a demo</a>`],
];
const cards = WAYS.map(([name, title, text, action]) => `<div>${tile(name)}<h3>${title}</h3><p class="sub">${text}</p>${action}</div>`).join('');

export default {
  path: '/contact/',
  title: 'Contact us',
  description: 'Talk to MagpieReply by live chat or email, or ask for a demo. Find the right address for security and privacy questions too.',
  styles: ['site.css', 'docs.css'],
  scripts: ['site.js', 'docs.js'],
  sections: [
    hero({
      crumbs: [['Home', '/'], ['Resources'], ['Contact']],
      title: 'Contact <em>MagpieReply</em>',
      lead: "Ask about setup, pricing or anything else you're wondering about. Pick whichever way suits you.",
      ctas: [],
    }),
    section({ cls: 'ways', inner: `<div class="ruled" style="--cols:3">${cards}</div>` }),
    faq({
      title: 'Before <em>you write</em>',
      lead: 'These may save you an email.',
      items: [
        ['How do I report a security problem?', 'Please write to <a href="mailto:security@magpiereply.com">security@magpiereply.com</a> with what you found and how to see it again. Our <a href="/security/">security page</a> explains how we protect your data.'],
        ['Who do I ask about my personal data?', 'Write to <a href="mailto:privacy@magpiereply.com">privacy@magpiereply.com</a>. You can also read the <a href="/privacy/">privacy policy</a> to see what we keep and why.'],
        ["I'm a customer of a business that uses MagpieReply. Can you help?", "It's best to write to that business directly. They know your order or account, and they run their own inbox."],
        ['Where do I find help with setup?', 'The <a href="/getting-started/">getting started guide</a> covers the first steps, and <a href="/developers/">the developer page</a> has code you can copy.'],
      ],
    }),
    cta({}),
  ],
};
