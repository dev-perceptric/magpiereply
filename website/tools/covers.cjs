// Draws the blog's covers from src/blog/covers.json: the site's line drawings on one of its four colors. A list of tools
// also shows the homepages of the first tools in it, and a guide shows a customer's question with its answer.
//   node tools/covers.cjs             every cover
//   node tools/covers.cjs <slug> ...  only these
// Needs Playwright with Chromium. Writes assets/blog/covers/<slug>.webp for the page and <slug>.jpg for link previews.
const { createServer } = require('node:http');
const { readFileSync, writeFileSync } = require('node:fs');
const { extname, join } = require('node:path');
const { chromium } = require('playwright');

const site = join(__dirname, '..');
const covers = JSON.parse(readFileSync(join(site, 'src/blog/covers.json'), 'utf8'));
const TYPES = { '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const TONES = {
  green: { back: '#0b8168', shade: '#09715b', lit: '#ffd75e' },
  amber: { back: '#ffc53d', shade: '#f7b61f', lit: '#c5e6dc' },
  indigo: { back: '#5151cd', shade: '#4545bd', lit: '#ffd75e' },
  violet: { back: '#8e4ec6', shade: '#8143b8', lit: '#ffd75e' },
};
const PAGES_AT_ONCE = 4;

// Our own homepage, and two whose screenshots are mostly empty, stay off the covers.
const SKIPPED = ['magpiereply', 'sitegpt', 'qualified'];

// The first three tools of a list that have a screenshot.
function screenshots(slug) {
  const post = readFileSync(join(site, `src/blog/posts/${slug}.md`), 'utf8');
  const ids = [...post.matchAll(/^!\[[^\]]*\]\(([a-z0-9-]+) /gm)].map(match => match[1]);
  return [...new Set(ids)].filter(id => !SKIPPED.includes(id)).slice(0, 3);
}

function markup(slug) {
  const { tone, figure, question, answer } = covers[slug];
  const { back, shade, lit } = TONES[tone];
  const windows = question ? '' : screenshots(slug).map((id, i) => `<div class="win w${i}"><p><i></i><i></i><i></i></p><img src="/assets/blog/shots/${id}.webp"></div>`).join('');
  const talk = question ? `<p class="q">${question}</p><p class="a">${answer}</p>` : '';
  return `<!doctype html><base href="/"><link rel="stylesheet" href="/assets/base.css"><style>
body{margin:0;background:none}
#c{position:relative;width:1200px;height:630px;overflow:hidden;background:${back}}
#c::before{content:'';position:absolute;width:900px;height:900px;border-radius:50%;background:${shade};left:-260px;top:120px}
.fig{position:absolute;aspect-ratio:5/4;--fig-on:${lit};--hairline-hi:#222;--hairline-edge:#222;--hairline-mid:#5d6b67;--hairline-lo:#9aa8a4;--hairline-stroke:1.15}
.list .fig{width:640px;left:-60px;top:70px}.guide .fig{width:760px;left:-50px;top:14px}
.win{position:absolute;width:560px;border-radius:14px;overflow:hidden;background:#fff;box-shadow:0 24px 50px -18px rgb(0 0 0/.45)}
.win p{height:26px;display:flex;gap:7px;align-items:center;padding-left:14px;background:#f4f4f4}.win i{width:9px;height:9px;border-radius:50%;background:#cfcfcf}
.win img{display:block;width:100%;height:auto}
.w0{left:590px;top:196px;z-index:3}.w1{left:690px;top:112px;z-index:2}.w2{left:790px;top:28px;z-index:1}
.q,.a{position:absolute;right:70px;max-width:600px;padding:22px 32px;font:500 36px/1.25 'Hanken Grotesk';text-wrap:balance;border-radius:34px}
.q{top:150px;background:#222;color:#fff;border-bottom-right-radius:8px}
.a{top:auto;bottom:140px;right:130px;background:#fff;color:#222;border-bottom-left-radius:8px;box-shadow:0 24px 50px -22px rgb(0 0 0/.4)}
</style><div id="c" class="${question ? 'guide' : 'list'}"><div class="fig" data-hairline="${figure}"></div>${windows}${talk}</div>`;
}

async function main() {
  const server = createServer((request, response) => {
    const path = decodeURIComponent(request.url.split('?')[0]);
    const slug = path.match(/^\/cover\/([a-z0-9-]+)$/)?.[1];
    if (slug) return response.setHeader('Content-Type', 'text/html; charset=utf-8').end(markup(slug));
    try {
      const file = readFileSync(join(site, path));
      return response.setHeader('Content-Type', TYPES[extname(path)] || 'application/octet-stream').end(file);
    } catch {
      return response.writeHead(404).end();
    }
  }).listen(0, '127.0.0.1');
  await new Promise(resolve => server.once('listening', resolve));
  const address = `http://127.0.0.1:${server.address().port}`;
  const slugs = process.argv.length > 2 ? process.argv.slice(2) : Object.keys(covers);
  const browser = await chromium.launch();
  const queue = [...slugs];

  async function worker() {
    const context = await browser.newContext({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 4 / 3 });
    const page = await context.newPage();
    for (let slug = queue.shift(); slug; slug = queue.shift()) {
      await page.goto(`${address}/cover/${slug}`);
      await page.evaluate(async () => {
        const { draw } = await import('/assets/figures/index.js');
        const stage = document.querySelector('.fig');
        const figure = draw(stage);
        if (stage.dataset.hairline === 'coins') figure.set([100, 225]); // two bills in dollars, one coin for each $25
        await document.fonts.ready;
        await Promise.all([...document.images].map(image => image.decode()));
      });
      await page.waitForTimeout(covers[slug].figure === 'coins' ? 1600 : 500);
      const big = await page.screenshot({ type: 'png' });
      const files = await page.evaluate(async png => {
        const picture = await createImageBitmap(await (await fetch(`data:image/png;base64,${png}`)).blob());
        const save = (width, height, type, quality) => {
          const canvas = Object.assign(document.createElement('canvas'), { width, height });
          const pen = canvas.getContext('2d');
          pen.imageSmoothingQuality = 'high';
          pen.drawImage(picture, 0, 0, width, height);
          return canvas.toDataURL(type, quality).split(',')[1];
        };
        return { webp: save(1600, 840, 'image/webp', 0.82), jpg: save(1200, 630, 'image/jpeg', 0.84) };
      }, big.toString('base64'));
      for (const [type, data] of Object.entries(files)) writeFileSync(join(site, `assets/blog/covers/${slug}.${type}`), Buffer.from(data, 'base64'));
      console.log(slug);
    }
    await context.close();
  }
  await Promise.all(Array.from({ length: PAGES_AT_ONCE }, worker));
  await browser.close();
  server.close();
}

main();
