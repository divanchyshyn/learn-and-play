import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { extname, join } from 'node:path';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { turnOffShifts } from './free';

test.beforeEach(({ page }) => turnOffShifts(page));

const TYPES: Record<string, string> = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2',
  '.webmanifest': 'application/manifest+json',
};

/** The built site, where a new version can be released while a page is open. */
async function site() {
  let release = 1;
  const server = createServer((request, response) => {
    void (async () => {
      const path = new URL(request.url!, 'http://localhost').pathname;
      const name = extname(path) ? path : '/index.html';
      const file = await readFile(join('dist', name)).catch(() => null);
      if (!file) {
        response.writeHead(404).end();
        return;
      }
      const text = (change: (text: string) => string) => (release === 1 ? file : change(file.toString()));
      response.writeHead(200, { 'content-type': TYPES[extname(name)] ?? 'text/plain', 'cache-control': 'no-cache' });
      response.end(
        name === '/index.html' ? text((html) => html.replace('<html', `<html data-release="${release}"`))
          // On a slow device it takes some seconds before the new version is in charge.
          : name === '/sw.js' ? text((code) => code.replace(/(url:"index\.html",revision:")/, `$1${release}`).replace('self.skipWaiting()', 'setTimeout(()=>self.skipWaiting(),3000)')) : file,
      );
    })();
  });
  await new Promise<void>((done) => { server.listen(0, done); });
  return {
    address: `http://localhost:${(server.address() as AddressInfo).port}`,
    release: () => { release += 1; },
    close: () => { server.closeAllConnections(); server.close(); },
  };
}

const kept = (page: Page) => page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
const kroner = (page: Page) => page.evaluate(() => (JSON.parse(localStorage.getItem('learnAndPlay:progress')!) as { progress: { kroner: number } }).progress.kroner);

test('works offline after one visit, also pages that were never opened', async ({ page, context }) => {
  const own = await site();
  await page.goto(own.address);
  await kept(page);
  own.close();
  await context.setOffline(true);
  await page.goto(`${own.address}/games/bridge/`);
  await expect(page).toHaveTitle('Brua – Lek og lær');
  await expect(page.getByRole('main').getByRole('button').first()).toBeVisible();
  await page.getByRole('link', { name: 'Til basen' }).click();
  await page.getByRole('link', { name: 'Verkstedet' }).click();
  await expect(page.getByRole('button', { name: /^Motor/ })).toBeVisible();
});

test('a new version waits for the next page, and keeps the progress', async ({ page }) => {
  const own = await site();
  const release = page.locator('html');
  await page.goto(own.address);
  await kept(page);
  await page.evaluate(() => {
    const save = JSON.parse(localStorage.getItem('learnAndPlay:progress')!) as { progress: { kroner: number } };
    save.progress.kroner = 321;
    localStorage.setItem('learnAndPlay:progress', JSON.stringify(save));
  });
  await page.goto(`${own.address}/games/bridge/`);
  await expect(page.getByRole('banner')).toContainText('321 kr');

  own.release();
  await page.waitForTimeout(3500);
  await page.evaluate(async () => {
    const registration = (await navigator.serviceWorker.getRegistration())!;
    await registration.update();
    while (!registration.waiting) await new Promise((done) => { setTimeout(done, 50); });
  });
  await expect(page).toHaveTitle('Brua – Lek og lær');
  await expect(release).not.toHaveAttribute('data-release');

  await page.getByRole('link', { name: 'Til basen' }).click();
  await expect(release).toHaveAttribute('data-release', '2', { timeout: 20_000 });
  await expect(page.getByRole('heading', { name: 'Basen' })).toBeAttached();
  await expect(page.getByRole('banner')).toContainText('321 kr');
  expect(await kroner(page)).toBe(321);
  // And then it is an ordinary app again.
  await page.getByRole('link', { name: 'For voksne' }).click();
  await expect(page.getByRole('heading', { name: 'For voksne' })).toBeVisible();
  own.close();
});
