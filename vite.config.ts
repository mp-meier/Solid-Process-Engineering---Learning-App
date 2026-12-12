import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import preact from '@preact/preset-vite';
import { defineConfig, type Plugin } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const lernblattFile = `${repoRoot}lernblatt/index.html`;
const pkg = JSON.parse(readFileSync(`${repoRoot}package.json`, 'utf8')) as { version: string };
const appVersion = `${pkg.version} (${process.env.GITHUB_SHA?.slice(0, 7) ?? new Date().toISOString().slice(0, 10)})`;

/** Liefert lernblatt/index.html unverändert mit aus (Dev-Server und Build). */
function lernblatt(): Plugin {
  return {
    name: 'spe-lernblatt',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const path = req.url?.split(/[?#]/)[0] ?? '';
        if (/\/lernblatt\/(index\.html)?$/.test(path)) {
          res.setHeader('Content-Type', 'text/html; charset=utf-8');
          res.end(readFileSync(lernblattFile));
          return;
        }
        next();
      });
    },
    buildStart() {
      this.addWatchFile(lernblattFile);
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'lernblatt/index.html', source: readFileSync(lernblattFile, 'utf8') });
    },
  };
}

export default defineConfig({
  root: 'app',
  // Relative Pfade: läuft unter jeder Basis-URL (GitHub Pages unter /<repo>/, Cloudflare/Netlify unter /).
  base: './',
  define: {
    __APP_VERSION__: JSON.stringify(appVersion),
  },
  build: {
    outDir: '../dist',
    emptyOutDir: true,
  },
  server: {
    fs: { allow: [repoRoot] },
  },
  plugins: [
    preact(),
    lernblatt(),
    VitePWA({
      registerType: 'prompt',
      injectRegister: false,
      includeAssets: ['icons/apple-touch-icon.png', 'icons/icon.svg'],
      manifest: {
        name: 'Solid Process Engineering – Lernen',
        short_name: 'SPE Lernen',
        description: 'Lern-App zur Vorbereitung auf die mündliche Promotionsprüfung',
        lang: 'de',
        start_url: './',
        scope: './',
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#16232B',
        theme_color: '#1F4E6B',
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2,webmanifest}'],
        navigateFallbackDenylist: [/\/lernblatt\//],
        cleanupOutdatedCaches: true,
      },
    }),
  ],
});
