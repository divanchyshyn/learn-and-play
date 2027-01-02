import { defineConfig } from '@playwright/test';
import { withoutShifts } from './e2e/free';

/** Several worktrees may test at the same time on one computer, so each folder gets its own port. */
const port = 20_000 + [...import.meta.dirname].reduce((sum, letter) => (sum * 31 + letter.charCodeAt(0)) % 10_000, 7);

/** Drawing 3D without a graphics chip is slow, so only one project does it. The others show that everything works without it. */
const flat = { args: ['--disable-3d-apis'] };

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  reporter: 'list',
  outputDir: './test-results',
  // A Norwegian device. `language.spec.ts` has an English one.
  // And without shifts, so that a test opens the game it is about. `shift.spec.ts` has them.
  use: { locale: 'nb-NO', baseURL: `http://localhost:${port}`, storageState: withoutShifts(`http://localhost:${port}`), trace: 'retain-on-failure', screenshot: 'only-on-failure' },
  projects: [
    { name: 'phone', testIgnore: '3d.spec.ts', use: { viewport: { width: 375, height: 812 }, hasTouch: true, launchOptions: flat } },
    { name: 'tablet', testIgnore: '3d.spec.ts', use: { viewport: { width: 1024, height: 768 }, hasTouch: true, launchOptions: flat } },
    { name: 'desktop', testIgnore: '3d.spec.ts', use: { viewport: { width: 1280, height: 800 }, launchOptions: flat } },
    {
      name: '3d',
      // Without a graphics chip the drawing takes every core. Beside other tests it could stand still for a minute.
      dependencies: ['phone', 'tablet', 'desktop'],
      workers: 1,
      testMatch: '3d.spec.ts',
      timeout: 90_000,
      use: { viewport: { width: 375, height: 667 }, launchOptions: { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] } },
    },
  ],
  webServer: {
    command: `npm run build && npm run build:demo && npm run preview -- --port ${port} --strictPort`,
    port,
    reuseExistingServer: false,
  },
});
