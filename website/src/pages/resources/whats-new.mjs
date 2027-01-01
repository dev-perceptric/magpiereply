import { UPDATES } from '../../updates.mjs';
import { cta, hero } from '../../sections.mjs';

const day = date => new Date(`${date}T00:00:00Z`).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });

const entries = UPDATES.map(({ date, title, text, items = [], link }, index) => {
  const list = items.length ? `<ul>${items.map(([name, about]) => `<li><b>${name}.</b> ${about}</li>`).join('')}</ul>` : '';
  const more = link ? `<p><a class="link" href="${link[1]}">${link[0]}</a></p>` : '';
  return `<article${index === 0 ? ' id="latest"' : ''}><time datetime="${date}">${day(date)}</time><div><h2>${title}</h2><p>${text}</p>${list}${more}</div></article>`;
}).join('');

export default {
  path: '/changelog/',
  title: "What's new",
  description: 'The latest updates to MagpieReply, with the date each one arrived: hand-offs, translation, picture reading, one-button setup and more.',
  styles: ['site.css', 'docs.css'],
  sections: [
    hero({
      crumbs: [['Home', '/'], ['Resources'], ["What's new"]],
      title: "What's new <em>in MagpieReply</em>",
      lead: "See what you can do today that you couldn't do before, newest first.",
      ctas: [['Get started', '/getting-started/'], ['Suggest an update', '/contact/', 'link']],
    }),
    `<section class="row"><div class="frame updates">${entries}</div></section>`,
    cta({}),
  ],
};
