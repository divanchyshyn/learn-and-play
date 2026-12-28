import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  build: {
    // three.js is larger than Vite's limit by itself. The budget that matters,
    // what loads before anything 3D, is checked in e2e/app.spec.ts.
    chunkSizeWarningLimit: 1500,
  },
  test: {
    projects: [
      { extends: true, test: { name: 'rules', include: ['src/**/*.test.ts'], environment: 'node' } },
      {
        extends: true,
        test: { name: 'screens', include: ['src/**/*.test.tsx'], environment: 'jsdom', setupFiles: './src/test/setup.ts' },
      },
    ],
  },
});
