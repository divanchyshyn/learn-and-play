import { createRequire } from 'node:module';
const { defineConfig } = createRequire('/home/user/learn-and-play/')('@playwright/test');
export default defineConfig({ testDir: '/home/user/learn-and-play/e2e', testMatch: 'offline.spec.ts', workers: 2, reporter: 'line', outputDir: '/tmp/claude-0/s/974011928353/scratchpad/off-results', timeout: 40000,
 use: { locale: 'nb-NO', viewport: { width: 1280, height: 800 }, trace: 'off', launchOptions: { executablePath: '/opt/pw-browsers/chromium', args: ['--disable-3d-apis'] } } });
