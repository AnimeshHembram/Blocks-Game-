import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import pkg from './package.json' with { type: 'json' };

/**
 * Fails fast if a font package is missing (usually: `npm install` hasn't been
 * run since the fonts were added). Runs before anything is built, so a
 * previous good build in dist/ is left untouched.
 */
function requireFontsPlugin(): Plugin {
  const fontsFile = resolve(process.cwd(), 'src/styles/fonts.ts');
  return {
    name: 'prismfall-require-fonts',
    async buildStart() {
      const specs = [...readFileSync(fontsFile, 'utf8').matchAll(/from '([^']+\.woff2)'/g)].map((m) => m[1]);
      const missing: string[] = [];
      for (const spec of specs) {
        const found = await this.resolve(spec, fontsFile);
        if (!found) missing.push(spec);
      }
      if (missing.length) {
        this.error(`Font files not found:\n  ${missing.join('\n  ')}\nRun "npm install" to install the font packages, then build again.`);
      }
    },
  };
}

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
      // Version from file *contents*, so any change to the game ships a new cache.
      const hash = createHash('sha256').update(assets.join('|'));
      for (const output of Object.values(bundle)) {
        hash.update(output.type === 'chunk' ? output.code : output.source);
      }
      const version = hash.digest('hex').slice(0, 12);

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

// ── Build targets ────────────────────────────────────────────────────────────
// Every place the game runs is a "target". The game and UI are shared; each
// target supplies its own platform layer in src/platform/<target>/ and its own
// build options here. Pick one with `--mode <target>` (default: web).
interface TargetOptions {
  /** Generate sw.js for offline play / PWA install. */
  serviceWorker: boolean;
  /** Keep the PWA manifest / home-screen icon links in index.html. */
  webAppMeta: boolean;
}

const TARGETS: Record<string, TargetOptions> = {
  web: { serviceWorker: true, webAppMeta: true },
  desktop: { serviceWorker: false, webAppMeta: false }, // packaged by Electron (desktop/)
};

/** Drops browser-install tags (manifest, home-screen icon) from builds that aren't installed from a browser. */
function stripWebAppMetaPlugin(): Plugin {
  return {
    name: 'prismfall-strip-web-app-meta',
    apply: 'build',
    transformIndexHtml: (html) =>
      html
        .replace(/\s*<link rel="manifest"[^>]*>/, '')
        .replace(/\s*<link rel="apple-touch-icon"[^>]*>/, '')
        .replace(/\s*<meta name="(apple-mobile-web-app-[a-z-]+|mobile-web-app-capable)"[^>]*>/g, ''),
  };
}

export default defineConfig(({ mode }) => {
  const target = mode in TARGETS ? mode : 'web';
  const options = TARGETS[target];
  const root = process.cwd();

  return {
    // Relative base so the build works from any static host, a sub-path, or a local file.
    base: './',
    plugins: [
      requireFontsPlugin(),
      react(),
      inlineAssetsPlugin(),
      ...(options.serviceWorker ? [serviceWorkerPlugin()] : []),
      ...(options.webAppMeta ? [] : [stripWebAppMetaPlugin()]),
    ],
    resolve: {
      alias: {
        '@platform': resolve(root, `src/platform/${target}/index.ts`),
      },
    },
    define: {
      __APP_VERSION__: JSON.stringify(pkg.version),
    },
    build: {
      target: 'es2022',
      // Fonts are embedded in the page so the game works offline and from a double-clicked file.
      assetsInlineLimit: (file: string) => (file.endsWith('.woff2') ? true : undefined),
      outDir: `dist/${target}`,
      emptyOutDir: true,
    },
  };
});
