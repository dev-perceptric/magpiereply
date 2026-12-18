import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { brotliCompress, constants, gzip } from 'node:zlib';
import { promisify } from 'node:util';
import { defineConfig } from 'vite';
import ruby from 'vite-plugin-ruby';
import vue from '@vitejs/plugin-vue';
import { aliases, vueOptions } from './vite.shared';
import yaml from '@rollup/plugin-yaml';

const COMPRESSIBLE = /\.(js|mjs|css|json|svg|html)$/;
// Files this small gain little and cost a request header check each.
const MIN_COMPRESS_BYTES = 1024;

const brotli = promisify(brotliCompress);
const gzipAsync = promisify(gzip);

// Each dashboard language other than English becomes one file, fetched when first used.
const DASHBOARD_LOCALE_FILE = /dashboard\/i18n\/locale\/([^/]+)\/[^/]+\.json$/;

const languageChunk = id => {
  const match = id.match(DASHBOARD_LOCALE_FILE);
  if (match && match[1] !== 'en') return `locale-${match[1]}`;
  return undefined;
};

// Writes .br and .gz copies next to each built file, compressed once at the strongest setting.
// Rails sends the copy the browser accepts, so nothing is compressed while serving.
const precompress = () => {
  let outDir = '';
  const compressFile = async path => {
    const content = await readFile(path);
    if (content.length < MIN_COMPRESS_BYTES) return;
    const [br, gz] = await Promise.all([
      brotli(content, {
        params: {
          [constants.BROTLI_PARAM_QUALITY]: constants.BROTLI_MAX_QUALITY,
          [constants.BROTLI_PARAM_SIZE_HINT]: content.length,
        },
      }),
      gzipAsync(content, { level: constants.Z_BEST_COMPRESSION }),
    ]);
    await Promise.all([
      writeFile(`${path}.br`, br),
      writeFile(`${path}.gz`, gz),
    ]);
  };
  return {
    name: 'magpie-precompress',
    apply: 'build',
    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir);
    },
    async closeBundle() {
      const entries = await readdir(outDir, {
        recursive: true,
        withFileTypes: true,
      });
      const files = entries
        .filter(entry => entry.isFile() && COMPRESSIBLE.test(entry.name))
        .map(entry => join(entry.parentPath, entry.name));
      await Promise.all(files.map(compressFile));
    },
  };
};

export default defineConfig({
  plugins: [ruby(), vue(vueOptions), yaml(), precompress()],
  build: {
    rollupOptions: {
      output: {
        manualChunks: languageChunk,
      },
    },
  },
  css: {
    preprocessorOptions: {
      scss: {
        api: 'modern-compiler',
      },
    },
  },
  resolve: { alias: aliases },
});
