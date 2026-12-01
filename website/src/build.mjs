// Builds every page in src/pages/ into plain HTML next to the site's other files:
// a page with path '/pricing/' becomes pricing/index.html, '/' becomes index.html, '/404' becomes 404.html.
//   node src/build.mjs                      (every page)
//   node src/build.mjs src/pages/inbox.mjs  (only the pages named)
import { mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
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
const only = process.argv.slice(2).map(arg => join(process.cwd(), arg));
const list = only.length ? only : files(pagesDir).sort();
for (const file of list) {
  const { default: spec } = await import(pathToFileURL(file).href);
  if (seen.has(spec.path)) throw new Error(`Two pages use ${spec.path}`);
  seen.add(spec.path);
  const html = page({ ...spec, body: spec.sections.join('\n') });
  const out = spec.path === '/404' ? join(site, '404.html') : join(site, spec.path, 'index.html');
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, html);
  console.log(`${spec.path} → ${out.replace(site, '')}`);
}
console.log(`${seen.size} pages built`);
