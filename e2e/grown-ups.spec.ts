import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { expectGoodLayout, watch } from './checks';

test('moves everything to another device in a file, and turns a topic on', async ({ page, browser, baseURL }) => {
  const problems = watch(page, baseURL!);
  await page.goto('/grown-ups/');
  await page.getByRole('group', { name: 'Gangetabellen' }).getByRole('radio', { name: 'På' }).check();
  await expect(page.getByRole('radio', { name: 'På', checked: true })).toHaveCount(1);
  await page.getByText('Se hva som sitter').first().click();
  await expect(page.getByText('Pluss til 20', { exact: true })).toBeVisible();
  await expectGoodLayout(page);

  const saving = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Lagre til fil' }).click();
  const file = await saving;
  expect(file.suggestedFilename()).toMatch(/^lek-og-laer-\d{4}-\d\d-\d\d\.json$/);
  const saved = JSON.parse(await readFile(await file.path(), 'utf8')) as { progress: { kroner: number } };
  saved.progress.kroner = 777;

  const other = await browser.newContext({ baseURL: baseURL! });
  const there = await other.newPage();
  await there.goto('/grown-ups/');
  await there.getByLabel('Fil å hente').setInputFiles({ name: 'save.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(saved)) });
  await there.getByRole('dialog').getByRole('button', { name: 'Hent fra fila' }).click();
  await there.reload();
  await expect(there.getByRole('banner')).toContainText('777 kr');
  await expect(there.getByRole('radio', { name: 'På', checked: true })).toHaveCount(1);
  await other.close();
  expect(problems).toEqual([]);
});
