// Builds every page in src/pages/ into plain HTML next to the site's other files:
// a page with path '/pricing/' becomes pricing/index.html, '/' becomes index.html, '/404' becomes 404.html.
// The blog comes from src/blog/. Its pages aren't committed: blog/ is only for looking at every post on your own computer,
// with the ones still to come. The site's image is built with --releases (Dockerfile).
//   node src/build.mjs                      (every page and the blog)
//   node src/build.mjs --releases <folder>  (a folder for each moment a post goes live, for release.sh)
//   node src/build.mjs src/pages/inbox.mjs  (only the pages named)
import { mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { blogAt, releaseTimes } from './blog/blog.mjs';
import { page } from './layout.mjs';

const site = fileURLToPath(new URL('..', import.meta.url));
const pagesDir = fileURLToPath(new URL('./pages/', import.meta.url));

function files(dir) {
  return readdirSync(dir).flatMap(name => {
    const full = join(dir, name);
    return statSync(full).isDirectory() ? files(full) : name.endsWith('.mjs') && !name.startsWith('_') ? [full] : [];
  });
}

const seen = new Set();
function write(spec, folder = site) {
  const out = spec.path === '/404' ? join(folder, '404.html') : join(folder, spec.path, 'index.html');
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, page({ ...spec, body: spec.sections.join('\n') }));
}

function writeOnce(spec) {
  if (seen.has(spec.path)) throw new Error(`Two pages use ${spec.path}`);
  seen.add(spec.path);
  write(spec);
  console.log(spec.path);
}

// One folder per release, named after its time in seconds. It holds only the files that change at that moment: the new
// post, the list, the sitemap and any older post that can now link to the new one.
function writeReleases(folder) {
  const before = new Map();
  const isNew = (name, content) => before.get(name) !== content && before.set(name, content);
  const sitemap = readFileSync(join(site, 'sitemap.xml'), 'utf8');
  for (const time of releaseTimes()) {
    const release = join(folder, String(time / 1000));
    const blog = blogAt(time);
    blog.pages.filter(spec => isNew(spec.path, JSON.stringify(spec))).forEach(spec => write(spec, release));
    writeFileSync(join(release, 'sitemap.xml'), sitemap.replace('</urlset>', `${blog.sitemap}</urlset>`));
  }
  console.log(`${releaseTimes().length} releases written to ${folder}`);
}

const args = process.argv.slice(2);
if (args[0] === '--releases') {
  writeReleases(args[1]);
} else {
  const list = args.length ? args.map(arg => join(process.cwd(), arg)) : files(pagesDir).sort();
  for (const file of list) writeOnce((await import(pathToFileURL(file).href)).default);
  if (!args.length) {
    rmSync(join(site, 'blog'), { recursive: true, force: true });
    blogAt(Infinity).pages.forEach(writeOnce);
  }
  console.log(`${seen.size} pages built`);
}
