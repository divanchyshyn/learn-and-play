import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { expectGoodLayout, watch } from './checks';

test('moves everything to another device in a file, and turns a topic on', async ({ page, browser, baseURL }) => {
  const problems = watch(page, baseURL!);
  await page.goto('/grown-ups/');
  await page.getByRole('heading', { name: 'Hva som øves' }).click();
  await page.getByRole('group', { name: 'Gangetabellen' }).getByRole('radio', { name: 'På' }).check();
  await expect(page.getByRole('radio', { name: 'På', checked: true })).toHaveCount(1);
  await page.getByText('Se hva som sitter').first().click();
  await expect(page.getByText('Pluss til 20', { exact: true })).toBeVisible();
  await expectGoodLayout(page);

  await page.getByRole('heading', { name: 'Lagring' }).click();
  const saving = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Lagre til fil' }).click();
  const file = await saving;
  expect(file.suggestedFilename()).toMatch(/^lek-og-laer-\d{4}-\d\d-\d\d\.json$/);
  const saved = JSON.parse(await readFile(await file.path(), 'utf8')) as { progress: { kroner: number } };
  saved.progress.kroner = 777;

  const other = await browser.newContext({ baseURL: baseURL! });
  const there = await other.newPage();
  await there.goto('/grown-ups/');
  await there.getByRole('heading', { name: 'Lagring' }).click();
  await there.getByLabel('Fil å hente').setInputFiles({ name: 'save.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(saved)) });
  await there.getByRole('dialog').getByRole('button', { name: 'Hent fra fila' }).click();
  await there.reload();
  await expect(there.getByRole('banner')).toContainText('777 kr');
  await there.getByRole('heading', { name: 'Hva som øves' }).click();
  await expect(there.getByRole('radio', { name: 'På', checked: true })).toHaveCount(1);
  await other.close();
  expect(problems).toEqual([]);
});

test('tells what was done today and the days before, in a picture and in numbers', async ({ page, baseURL }) => {
  const problems = watch(page, baseURL!);
  const now = new Date();
  const date = [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((part) => String(part).padStart(2, '0')).join('-');
  await page.addInitScript((save) => localStorage.setItem('learnAndPlay:progress', save), JSON.stringify({
    app: 'learn-and-play', version: 1, progress: { days: { [date]: { seconds: 600, tasks: { to20: [6, 2, 1, 0], tables: [1, 0, 1, 9] } } } },
  }));
  await page.goto('/grown-ups/');
  await expect(page.getByText('10 min med appen framme, 20 oppgaver.')).toBeVisible();
  await expect(page.getByRole('heading', { name: '9 av 20 oppgaver ble klikket forbi' })).toBeVisible();
  await expectGoodLayout(page);
  await page.getByRole('heading', { name: 'De siste 14 dagene' }).click();
  await expect(page.getByRole('table', { name: 'Dag for dag' }).getByRole('row')).toHaveCount(15);
  await expect(page.getByRole('table', { name: 'Etter del, samlet' }).getByRole('row', { name: /^Tall 7 2 2 9$/ })).toBeVisible();
  await expectGoodLayout(page);
  expect(problems).toEqual([]);
});
