import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { OCR_CACHE_NAME, ocrAssetsPlugin, ocrAssetsVersion } from './ocr-assets.ts';

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as {
  version: string;
};

/** Short git commit hash, shown in Settings → About so a build can be traced to a commit. */
function commitHash(): string {
  if (process.env.GITHUB_SHA) return process.env.GITHUB_SHA.slice(0, 7);
  try {
    return execSync('git rev-parse --short HEAD').toString().trim();
  } catch {
    return 'dev';
  }
}

// The app is served from https://<user>.github.io/Tracker/, so every mode (dev server,
// preview and production) uses "/Tracker/" as the base path; that keeps them identical.
// Override with BASE_PATH for other hosts.
const BASE_PATH = process.env.BASE_PATH ?? '/Tracker/';

// Theme colour used by the browser UI and the installed app's splash screen.
const THEME_COLOR = '#0f172a';

// Where the label reader's files are served, relative to BASE_PATH (see ocr-assets.ts).
const OCR_ASSETS_PATH = `tesseract/${ocrAssetsVersion()}/`;

export default defineConfig(() => ({
  base: BASE_PATH,
  define: {
    __APP_VERSION__: JSON.stringify(pkg.version),
    __COMMIT_HASH__: JSON.stringify(commitHash()),
    __BUILD_DATE__: JSON.stringify(new Date().toISOString()),
    __OCR_ASSETS_PATH__: JSON.stringify(OCR_ASSETS_PATH),
    __OCR_CACHE_NAME__: JSON.stringify(OCR_CACHE_NAME),
  },
  plugins: [
    ocrAssetsPlugin(),
    react(),
    VitePWA({
      // Ask the user before switching to a new version, so a half-filled form is never lost.
      registerType: 'prompt',
      includeAssets: ['favicon.ico', 'favicon.svg', 'apple-touch-icon-180x180.png'],
      manifest: {
        id: BASE_PATH,
        name: 'Tracker: Nutrition & Workouts',
        short_name: 'Tracker',
        description:
          'Track calories, protein and gym workouts. Works offline; your data stays on your phone.',
        lang: 'en',
        start_url: BASE_PATH,
        scope: BASE_PATH,
        display: 'standalone',
        orientation: 'portrait',
        theme_color: THEME_COLOR,
        background_color: THEME_COLOR,
        categories: ['health', 'fitness', 'food'],
        icons: [
          { src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png' },
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          {
            src: 'maskable-icon-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
        // Shown by Chrome on Android in the install dialog. Taken from the app with demo
        // data (see README); they are 824×1830, as listed.
        screenshots: [
          ['today', 'Calories and protein against your daily goals'],
          ['workout', 'Log a workout set by set, with last time to beat'],
          ['insights', 'Monthly averages and a goal adherence calendar'],
          ['progress', 'Personal records and progress for each exercise'],
          ['products', 'Your products, scanned from labels or typed in'],
        ].map(([name, label]) => ({
          src: `screenshots/${name}.png`,
          sizes: '824x1830',
          type: 'image/png',
          form_factor: 'narrow',
          label,
        })),
      },
      workbox: {
        // Precache the app shell so it opens offline. The label reader (about 5 MB) is
        // cached the first time it is used, or from Settings → Label reader.
        globPatterns: ['**/*.{js,css,html,svg,png,ico,webmanifest}'],
        // The screenshots are only for the install dialog and the docs.
        globIgnores: ['tesseract/**', 'screenshots/**'],
        cleanupOutdatedCaches: true,
        // Control the page from the first visit, so the label reader is cached even if a
        // label is scanned before the app is reloaded. Updates still wait for "Update".
        clientsClaim: true,
        runtimeCaching: [
          {
            urlPattern: new RegExp(`${BASE_PATH}tesseract/`),
            handler: 'CacheFirst',
            options: {
              cacheName: OCR_CACHE_NAME,
              // Worker, core and language data, with room for one older version.
              expiration: { maxEntries: 10 },
              cacheableResponse: { statuses: [200] },
            },
          },
        ],
      },
    }),
  ],
}));
