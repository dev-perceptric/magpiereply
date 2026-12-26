// The blog: reads the posts in src/blog/posts/ and makes the pages build.mjs writes, one per post plus /blog/.
// `published:` is the moment a post goes live. A post without one is a draft and never goes live.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { esc, icon } from '../kit.mjs';
import { cta } from '../sections.mjs';
import { plain, renderer, slugOf } from './markdown.mjs';

const ORIGIN = 'https://magpiereply.com';
const WORDS_A_MINUTE = 230;
const POSTS_BEFORE_SEARCH = 8;
const KINDS = { best: 'Best tools', alternatives: 'Alternatives', guide: 'How to' };
const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
const COVERS = JSON.parse(read('./covers.json'));
const SITES = JSON.parse(read('./sites.json'));

// The day as it's written in the post, so a post for the evening keeps its own date.
const dayOf = moment => moment.slice(0, 10);
const showDay = (moment, dateStyle) => new Date(`${dayOf(moment)}T12:00:00Z`).toLocaleDateString('en-US', { dateStyle, timeZone: 'UTC' });
const coverPath = (slug, type) => `/assets/blog/covers/${slug}.${type}`;

function readPost(name) {
  const slug = name.replace(/\.md$/, '');
  const [, top, body] = read(`./posts/${name}`).match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  const about = Object.fromEntries(top.split('\n').map(line => [line.slice(0, line.indexOf(':')), line.slice(line.indexOf(':') + 1).trim()]));
  const [main, related] = body.split(/^## Related Posts$/m);
  const [article, faq] = main.split(/^## FAQ$/m);
  const words = plain(main.replace(/^!\[.*$/gm, '')).split(' ').length;
  return {
    slug,
    title: about.title,
    description: about.desc,
    kind: about.kind,
    published: about.published,
    time: Date.parse(about.published),
    updated: about.updated,
    minutes: Math.max(1, Math.round(words / WORDS_A_MINUTE)),
    article,
    questions: [...faq.matchAll(/^### (.+)\n([\s\S]*?)(?=^### |(?![\s\S]))/gm)].map(([, question, answer]) => [question, answer.trim()]),
    related: [...related.matchAll(/\]\(\/blog\/([a-z0-9-]+)\/\)/g)].map(match => match[1]),
    tools: about.kind === 'guide' ? [] : [...article.matchAll(/^### \d+\. (.+)$/gm)].map(match => match[1]),
  };
}

const everyPost = readdirSync(new URL('./posts/', import.meta.url))
  .filter(name => name.endsWith('.md'))
  .map(readPost);
const scheduled = everyPost.filter(post => post.published).sort((a, b) => b.time - a.time);
for (const post of scheduled) {
  if (Number.isNaN(post.time)) throw new Error(`${post.slug}: can't read the time in "published: ${post.published}"`);
}

function cover(post, { size = '', isFirst = false } = {}) {
  if (!existsSync(new URL(`../..${coverPath(post.slug, 'webp')}`, import.meta.url))) {
    throw new Error(`${post.slug} has no cover. Add it to covers.json and run node tools/covers.cjs ${post.slug}`);
  }
  return `<img src="${coverPath(post.slug, 'webp')}" alt="" width="1600" height="840"${size ? ` sizes="${size}"` : ''}${isFirst ? ' fetchpriority="high"' : ' loading="lazy"'}>`;
}

const facts = post => `${showDay(post.published, 'medium')} · ${post.minutes} min read`;

// The article's own headings. The tools in a list sit under the heading they belong to.
function contents(article) {
  const list = [...article.matchAll(/<h([23]) id="([^"]+)">(.*?)<\/h\1>/g)].map(([, level, id, label]) => ({ level, id, label: label.replace(/<[^>]+>/g, '') }));
  return list
    .filter(item => item.level === '2' || /^\d+\. /.test(item.label))
    .map(item => `<li${item.level === '3' ? ' class="inner"' : ''}><a href="#${item.id}">${item.label}</a></li>`)
    .join('');
}

const jsonLd = data => `<script type="application/ld+json">${JSON.stringify({ '@context': 'https://schema.org', ...data }).replace(/</g, '\\u003c')}</script>\n`;

function structuredData(post) {
  const url = `${ORIGIN}/blog/${post.slug}/`;
  const publisher = { '@type': 'Organization', name: 'MagpieReply', url: `${ORIGIN}/` };
  const list = (type, items) => jsonLd({ '@type': type, itemListElement: items.map((item, index) => ({ '@type': 'ListItem', position: index + 1, ...item })) });
  return [
    jsonLd({
      '@type': 'BlogPosting', headline: post.title, description: post.description, image: ORIGIN + coverPath(post.slug, 'jpg'),
      datePublished: post.published, dateModified: post.updated || post.published, author: { ...publisher, name: 'MagpieReply Team' }, publisher, mainEntityOfPage: url,
    }),
    jsonLd({ '@type': 'FAQPage', mainEntity: post.questions.map(([question, answer]) => ({ '@type': 'Question', name: plain(question), acceptedAnswer: { '@type': 'Answer', text: plain(answer) } })) }),
    list('BreadcrumbList', [{ name: 'Home', item: `${ORIGIN}/` }, { name: 'Blog', item: `${ORIGIN}/blog/` }, { name: post.title, item: url }]),
    post.tools.length ? list('ItemList', post.tools.map((name, index) => ({ name, url: `${url}#${slugOf(`${index + 1}. ${name}`)}` }))) : '',
  ].join('');
}

function postPage(post, livePosts) {
  const live = new Map(livePosts.map(other => [other.slug, other]));
  const posts = new Map(everyPost.map(({ slug }) => [slug, live.has(slug)]));
  const { render, inline } = renderer({ posts, sites: SITES, slug: post.slug });
  const article = render(post.article);
  const questions = post.questions.map(([question, answer], index) => `<details${index ? '' : ' open'}><summary>${inline(question)}</summary>${render(answer)}</details>`).join('');
  const missing = post.related.find(slug => !posts.has(slug));
  if (missing) throw new Error(`${post.slug}: "Related Posts" links to a post that isn't there: ${missing}`);
  const related = post.related.filter(slug => live.has(slug)).map(slug => {
    const other = live.get(slug);
    return `<a href="/blog/${slug}/">${cover(other)}<span><b>${esc(other.title)}</b><small>${facts(other)}</small></span></a>`;
  }).join('');
  const byline = post.updated ? `Last updated <time datetime="${post.updated}">${showDay(post.updated, 'long')}` : `<time datetime="${post.published}">${showDay(post.published, 'long')}`;
  const jumpTo = `${contents(article)}<li><a href="#faq">FAQ</a></li>`;
  return {
    path: `/blog/${post.slug}/`,
    title: post.title,
    description: post.description,
    isArticle: true,
    image: coverPath(post.slug, 'jpg'),
    head: structuredData(post),
    styles: ['site.css', 'blog.css'],
    scripts: ['site.js', 'blog.js'],
    sections: [
      `<section class="row"><div class="frame post-top"><div class="crumbs mono"><a href="/">Home</a><a href="/blog/">Blog</a><a href="/blog/#${post.kind}">${KINDS[post.kind]}</a></div><h1>${esc(post.title)}</h1><p class="mono">By MagpieReply Team · ${byline}</time> · ${post.minutes} min read</p>${cover(post, { isFirst: true })}</div></section>`,
      `<section class="row"><div class="frame post"><details class="jump" open><summary>Jump to</summary><ol>${jumpTo}</ol></details><article class="article">${article}<h2 id="faq">FAQ</h2><div class="faq">${questions}</div>${related ? `<h2 id="related">Related posts</h2><div class="related">${related}</div>` : ''}</article></div></section>`,
      cta(),
    ],
  };
}

function card(post, index) {
  return `<a class="post-card${index ? '' : ' wide'}" href="/blog/${post.slug}/" data-kind="${post.kind}">${cover(post, { isFirst: index < 2 })}<div><p class="mono">${KINDS[post.kind]} · ${facts(post)}</p><h2>${esc(post.title)}</h2><p class="sub">${esc(post.description)}</p></div></a>`;
}

function indexPage(posts) {
  const tabs = [['all', 'All'], ...Object.entries(KINDS)].map(([kind, label]) => `<button type="button" data-show="${kind}" aria-pressed="${kind === 'all'}">${label}</button>`).join('');
  const finder = posts.length < POSTS_BEFORE_SEARCH ? '' : `<div class="finder" hidden><div class="tabs" role="group" aria-label="Kind of post">${tabs}</div><label>${icon('search', 18)}<input type="search" placeholder="Search ${posts.length} posts" aria-label="Search posts"></label></div><p class="unseen" role="status"></p>`;
  return {
    path: '/blog/',
    title: 'Blog',
    description: 'Tool comparisons with real prices and how-to guides for customer support, AI agents, shared inboxes, WhatsApp and phone calls.',
    head: jsonLd({ '@type': 'Blog', name: 'The MagpieReply blog', url: `${ORIGIN}/blog/`, publisher: { '@type': 'Organization', name: 'MagpieReply', url: `${ORIGIN}/` } }),
    styles: ['site.css', 'blog.css'],
    scripts: ['site.js', 'blog.js'],
    sections: [
      `<section class="row"><div class="frame blog-top"><h1>The MagpieReply <em>blog</em></h1><p class="lead">Tools compared with real prices, and guides for answering customers with a small team.</p></div></section>`,
      `<section class="row"><div class="frame blog-list">${finder}<div class="cards">${posts.map(card).join('')}</div><p class="none" hidden>No posts match that search. Try a shorter word, such as "WhatsApp" or "refund".</p><p class="more" hidden><button type="button" class="btn">Show more posts</button></p></div></section>`,
      cta(),
    ],
  };
}

// Every moment something goes live, soonest first.
export const releaseTimes = () => [...new Set(scheduled.map(post => post.time))].sort((a, b) => a - b);

// The blog as it is at one moment: its pages, newest post first, and their lines for sitemap.xml.
export function blogAt(moment) {
  const posts = scheduled.filter(post => post.time <= moment);
  const address = (path, day) => `  <url><loc>${ORIGIN}${path}</loc><lastmod>${day}</lastmod></url>\n`;
  return {
    pages: [indexPage(posts), ...posts.map(post => postPage(post, posts))],
    sitemap: [address('/blog/', dayOf(posts[0].published)), ...posts.map(post => address(`/blog/${post.slug}/`, dayOf(post.updated || post.published)))].join(''),
  };
}
