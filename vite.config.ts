import { readFileSync } from 'node:fs';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { defineConfig } from 'vitest/config';

/** Old addresses, which the server sends on. The kept copy of the app must let them through. */
const redirected = readFileSync(new URL('public/_redirects', import.meta.url), 'utf8')
  .split('\n')
  .filter((line) => line.startsWith('/') && !line.includes('*'))
  .map((line) => new RegExp(`^${line.split(' ')[0]}(/|$)`));

/** Makes the app installable, and keeps a copy of all of it so that it works offline. `src/app/offline.ts` starts it. */
const offline = VitePWA({
  injectRegister: false,
  // A new version waits until the app says so, never in the middle of a game.
  registerType: 'prompt',
  includeManifestIcons: false,
  manifest: {
    id: '/',
    name: 'Lek og lær',
    short_name: 'Lek og lær',
    description: 'Spill med matte i en havn.',
    lang: 'nb',
    start_url: '/',
    display: 'standalone',
    background_color: '#14222c',
    theme_color: '#233844',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icon-full.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  },
  workbox: {
    globPatterns: ['**/*.{html,js,css,woff2,svg}'],
    navigateFallbackDenylist: redirected,
    inlineWorkboxRuntime: true,
    sourcemap: false,
  },
});

export default defineConfig({
  plugins: [react(), offline],
  build: {
    // three.js is larger than Vite's limit by itself. The budget that matters,
    // what loads before anything 3D, is checked in e2e/app.spec.ts.
    chunkSizeWarningLimit: 1500,
  },
  test: {
    projects: [
      // Some play whole games for thousands of problems, beside each other.
      { extends: true, test: { name: 'rules', include: ['src/**/*.test.ts'], environment: 'node', testTimeout: 60_000 } },
      {
        extends: true,
        test: { name: 'screens', include: ['src/**/*.test.tsx'], environment: 'jsdom', setupFiles: './src/test/setup.ts' },
      },
    ],
  },
});
