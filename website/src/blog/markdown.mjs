// Turns a post's Markdown into the blog's HTML. It covers what the posts use: headings, lists, tables, quotes, code,
// screenshots (![alt](tool-id "caption")) and the blocks that open with ::name and close with ::end.
import { existsSync } from 'node:fs';
import { esc } from '../kit.mjs';

const site = new URL('../../', import.meta.url);
const HEADING = /^(#{2,4}) (.+)$/;
const ITEM = /^(\s*)([-*]|\d+\.) (.*)$/;
const SCREENSHOT = /^!\[([^\]]*)\]\(([a-z0-9-]+)(?: "([^"]*)")?\)$/;
const STARTS_BLOCK = /^(#{2,4} |!\[|\||>|::|```|\s*[-*] |\s*\d+\. )/;
const LABEL = /^\*\*(Pros|Cons):\*\*$/;

export const slugOf = text =>
  text.replace(/[*`]/g, '').toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// The words of a piece of Markdown, for descriptions and structured data.
export const plain = text =>
  text.replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').replace(/\*\*|`/g, '').replace(/^\s*(?:[-*]|\d+\.) /gm, '').replace(/\s+/g, ' ').trim();

// posts: slug → true when that post is live. A link to a post that comes later is plain text until then, and a link to one
// that doesn't exist fails the build. sites: tool id → its homepage.
export function renderer({ posts, sites, slug }) {
  const fail = problem => {
    throw new Error(`${slug}: ${problem}`);
  };

  function link(label, href) {
    const post = href.match(/^\/blog\/([a-z0-9-]+)\/$/);
    if (post && !posts.has(post[1])) fail(`links to a post that isn't there: ${href}`);
    if (post && !posts.get(post[1])) return label;
    if (!post && href.startsWith('/')) {
      const path = href.replace(/[#?].*$/, '');
      if (path !== '/blog/' && !existsSync(new URL(`.${path}index.html`, site))) fail(`links to a page that isn't there: ${href}`);
    }
    const isOutside = /^https?:/.test(href);
    return `<a href="${href}"${isOutside ? ' target="_blank" rel="noopener"' : ''}>${label}</a>`;
  }

  function inline(text) {
    const codes = [];
    return esc(text)
      .replace(/`([^`]+)`/g, (_, code) => `\u0001${codes.push(`<code>${code}</code>`) - 1}\u0002`)
      .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label, href) => link(label, href))
      .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
      .replace(/(^|[^*\w])\*([^*\n]+)\*(?!\w)/g, '$1<em>$2</em>')
      .replace(/\u0001(\d+)\u0002/g, (_, index) => codes[index]);
  }

  function screenshot([, alt, id, caption]) {
    if (!sites[id]) fail(`has a screenshot of "${id}", which isn't in sites.json`);
    const address = sites[id].replace(/^https:\/\/(www\.)?/, '').replace(/\/$/, '');
    return `<figure class="shot"><div class="shot-bar"><i></i><i></i><i></i><span>${address}</span></div><img src="/assets/blog/shots/${id}.webp" alt="${esc(alt)}" width="1440" height="900" loading="lazy"><figcaption>${esc(caption || alt)}</figcaption></figure>`;
  }

  function table(rows) {
    const cells = row => row.trim().replace(/^\||\|$/g, '').split('|').map(cell => inline(cell.trim()));
    const [head, , ...body] = rows;
    const line = (row, tag) => `<tr>${cells(row).map(cell => `<${tag}>${cell}</${tag}>`).join('')}</tr>`;
    return `<div class="tw" tabindex="0"><table><thead>${line(head, 'th')}</thead><tbody>${body.map(row => line(row, 'td')).join('')}</tbody></table></div>`;
  }

  function block(name, title, lines) {
    const heading = title ? `<p class="box-title">${inline(title)}</p>` : '';
    if (name === 'copy') return `<div class="box copy">${heading}<div class="copy-text">${esc(lines.join('\n').trim())}</div><button type="button" class="copy-btn">Copy text</button></div>`;
    if (['answer', 'checklist', 'note'].includes(name)) return `<div class="box ${name}">${heading}${render(lines.join('\n'))}</div>`;
    return fail(`has a block nobody styles: ::${name}`);
  }

  function magpie(text) {
    const [title, words, href, label] = text.split('|').map(part => part.trim());
    return `<aside class="box pitch"><h3>${inline(title)}</h3><p>${inline(words)}</p>${link(esc(label), href).replace('<a ', '<a class="btn" ')}</aside>`;
  }

  // Reads the list that starts at lines[start]. Returns its HTML and the line after it.
  function list(lines, start, cls = '') {
    const [, indent, marker] = lines[start].match(ITEM);
    const depth = indent.length;
    const isNumbered = /\d/.test(marker);
    const items = [];
    let at = start;
    while (at < lines.length) {
      if (!lines[at].trim()) {
        let next = at + 1;
        while (next < lines.length && !lines[next].trim()) next += 1;
        const following = (lines[next] || '').match(ITEM);
        const isSameList = following && following[1].length === depth && /\d/.test(following[2]) === isNumbered;
        const isInside = /^\s{2,}\S/.test(lines[next] || '') && (!following || following[1].length > depth);
        if (!isSameList && !isInside) break;
        at = next;
        continue;
      }
      const item = lines[at].match(ITEM);
      if (item && item[1].length > depth) {
        const nested = list(lines, at);
        items[items.length - 1] += nested.html;
        at = nested.next;
      } else if (item) {
        if (item[1].length < depth || /\d/.test(item[2]) !== isNumbered) break;
        items.push(inline(item[3]));
        at += 1;
      } else if (/^\s{2,}\S/.test(lines[at])) {
        items[items.length - 1] += `<p>${inline(lines[at].trim())}</p>`;
        at += 1;
      } else {
        break;
      }
    }
    const first = parseInt(marker, 10);
    const open = isNumbered ? `<ol${first > 1 ? ` start="${first}"` : ''}>` : `<ul${cls ? ` class="${cls}"` : ''}>`;
    return { html: `${open}${items.map(item => `<li><div>${item}</div></li>`).join('')}</${isNumbered ? 'ol' : 'ul'}>`, next: at };
  }

  const ids = new Set();
  function headingId(text) {
    const base = slugOf(text);
    let id = base;
    for (let n = 2; ids.has(id); n += 1) id = `${base}-${n}`;
    ids.add(id);
    return id;
  }

  function render(markdown) {
    const lines = markdown.split('\n');
    const html = [];
    let at = 0;
    const takeWhile = test => {
      const taken = [];
      while (at < lines.length && test(lines[at])) taken.push(lines[at++]);
      return taken;
    };
    while (at < lines.length) {
      const line = lines[at];
      const heading = line.match(HEADING);
      const opening = line.match(/^::([a-z]+) ?(.*)$/);
      if (!line.trim()) {
        at += 1;
      } else if (heading) {
        const level = heading[1].length;
        html.push(`<h${level} id="${headingId(heading[2])}">${inline(heading[2])}</h${level}>`);
        at += 1;
      } else if (SCREENSHOT.test(line)) {
        html.push(screenshot(line.match(SCREENSHOT)));
        at += 1;
      } else if (opening?.[1] === 'magpie') {
        html.push(magpie(opening[2]));
        at += 1;
      } else if (opening) {
        at += 1;
        const inside = takeWhile(text => text.trim() !== '::end');
        if (at === lines.length) fail(`::${opening[1]} never ends`);
        at += 1;
        html.push(block(opening[1], opening[2], inside));
      } else if (line.startsWith('```')) {
        at += 1;
        html.push(`<pre><code>${esc(takeWhile(text => !text.startsWith('```')).join('\n'))}</code></pre>`);
        at += 1;
      } else if (line.startsWith('|')) {
        html.push(table(takeWhile(text => text.startsWith('|'))));
      } else if (line.startsWith('>')) {
        html.push(`<blockquote>${render(takeWhile(text => text.startsWith('>')).map(text => text.replace(/^> ?/, '')).join('\n'))}</blockquote>`);
      } else if (ITEM.test(line)) {
        const { html: items, next } = list(lines, at);
        html.push(items);
        at = next;
      } else if (LABEL.test(line)) {
        const kind = line.match(LABEL)[1].toLowerCase();
        at += 1;
        while (!lines[at].trim()) at += 1;
        const { html: items, next } = list(lines, at, kind);
        html.push(`<p><strong>${kind === 'pros' ? 'Pros:' : 'Cons:'}</strong></p>${items}`);
        at = next;
      } else {
        at += 1;
        const rest = takeWhile(text => text.trim() && !STARTS_BLOCK.test(text));
        html.push(`<p>${[line, ...rest].map(inline).join('<br>')}</p>`);
      }
    }
    return html.join('\n');
  }

  return { render, inline };
}
