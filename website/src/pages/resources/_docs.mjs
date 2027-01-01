// Pieces the developer pages share. Their styles and the Copy button are in assets/docs.css and assets/docs.js.
import { esc } from '../../kit.mjs';

export const DOCS_ASSETS = { styles: ['site.css', 'docs.css'], scripts: ['site.js', 'docs.js'] };

export const code = (text, title) =>
  `<div class="code"><div class="code-top"><span>${title}</span><button class="copy" type="button">Copy</button></div><pre tabindex="0"><code>${esc(text)}</code></pre></div>`;

// A page with its contents on the left. groups: [{ id, title, html }]
export function docs(groups, label) {
  const list = groups.map(({ id, title }) => `<li><a href="#${id}">${title}</a></li>`).join('');
  const body = groups.map(({ id, title, html }) => `<section id="${id}"><h2>${title}</h2>${html}</section>`).join('');
  return `<section class="row"><div class="frame docs"><aside><details class="toc" open><summary>${label}</summary><ul>${list}</ul></details></aside><div class="docs-body">${body}</div></div></section>`;
}
