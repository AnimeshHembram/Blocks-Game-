import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { createHash } from 'node:crypto';
import { readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

/**
 * Inlines the JS and CSS bundles into dist/index.html so the built game is a
 * single self-contained file. It then works from a double-click (file://),
 * VS Code Live Server, or any static host — no module loading across files.
 */
function inlineAssetsPlugin(): Plugin {
  return {
    name: 'prismfall-inline-assets',
    apply: 'build',
    enforce: 'post',
    // The root index.html carries a small redirect for people who open it
    // without the dev server; the built page must not include it.
    transformIndexHtml: {
      order: 'pre',
      handler: (html) => html.replace(/<!-- dev-redirect:start -->[\s\S]*?<!-- dev-redirect:end -->\s*/, ''),
    },
    generateBundle(_options, bundle) {
      const html = bundle['index.html'];
      if (!html || html.type !== 'asset') return;
      let source = String(html.source);

      for (const [fileName, output] of Object.entries(bundle)) {
        if (fileName.endsWith('.js') && output.type === 'chunk') {
          const re = new RegExp(`<script[^>]*src="\\.?/?${escapeRegExp(fileName)}"[^>]*></script>`);
          if (!re.test(source)) continue;
          const code = output.code.replace(/<\/script/gi, '<\\/script');
          source = source.replace(re, () => '');
          // Module scripts run after parsing, so putting it at the end of <body> keeps the same order.
          source = source.replace('</body>', () => `<script type="module">\n${code}\n</script>\n</body>`);
          delete bundle[fileName];
        } else if (fileName.endsWith('.css') && output.type === 'asset') {
          const re = new RegExp(`<link[^>]*href="\\.?/?${escapeRegExp(fileName)}"[^>]*>`);
          if (!re.test(source)) continue;
          const css = String(output.source).replace(/<\/style/gi, '<\\/style');
          source = source.replace(re, () => `<style>\n${css}\n</style>`);
          delete bundle[fileName];
        }
      }
      html.source = source;
    },
  };
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Generates `sw.js` at build time with a precache list of every emitted asset
 * (hashed JS/CSS + public files). No runtime dependency, no Workbox.
 */
function serviceWorkerPlugin(): Plugin {
  const publicDir = join(process.cwd(), 'public');

  const listPublic = (dir: string): string[] =>
    readdirSync(dir).flatMap((name) => {
      const full = join(dir, name);
      return statSync(full).isDirectory() ? listPublic(full) : [relative(publicDir, full).replace(/\\/g, '/')];
    });

  return {
    name: 'prismfall-service-worker',
    apply: 'build',
    enforce: 'post',
    generateBundle(_options, bundle) {
      const files = new Set<string>(['./', './index.html']);
      for (const fileName of Object.keys(bundle)) files.add(`./${fileName}`);
      for (const fileName of listPublic(publicDir)) files.add(`./${fileName}`);

      const assets = [...files].sort();
      const version = createHash('sha256').update(assets.join('|')).digest('hex').slice(0, 12);

      const source = `/* Prismfall service worker — generated at build time. */
const CACHE = 'prismfall-${version}';
const ASSETS = ${JSON.stringify(assets, null, 2)};

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('prismfall-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Page navigations: try the network first so updates arrive, fall back to the cached shell offline.
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put('./', copy));
          return response;
        })
        .catch(() => caches.match('./', { ignoreVary: true }).then((r) => r || caches.match('./index.html', { ignoreVary: true })))
    );
    return;
  }

  // Static assets: cache first (hashed file names make this safe), then network.
  event.respondWith(
    caches.match(request, { ignoreVary: true }).then((cached) => {
      if (cached) return cached;
      return fetch(request).then((response) => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put(request, copy));
        }
        return response;
      });
    })
  );
});
`;
      this.emitFile({ type: 'asset', fileName: 'sw.js', source });
    },
  };
}

export default defineConfig({
  // Relative base so the build works from any static host or sub-path (GitHub Pages, Netlify, etc.).
  base: './',
  plugins: [react(), inlineAssetsPlugin(), serviceWorkerPlugin()],
  build: {
    target: 'es2022',
  },
});
