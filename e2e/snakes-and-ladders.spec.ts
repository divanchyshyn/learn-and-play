import { expect, test } from '@playwright/test';
import { expectGoodLayout, watch } from './checks';

test('misses a square, gets help, finds the right one, and gets the turn back from the computer', async ({ page, baseURL }) => {
  const problems = watch(page, baseURL!);
  await page.goto('/');
  await page.getByRole('link', { name: 'Slanger og stiger' }).click();
  await expect(page.getByText('Først til 20 vinner.')).toBeVisible();
  await expectGoodLayout(page);
  await page.getByRole('button', { name: 'Mot maskinen' }).click();
  await expectGoodLayout(page);

  const from = Number(await page.getByLabel(/^Du står på/).innerText());
  const crates = await page.getByRole('group', { name: /^Kassa sier/ }).all();
  const loads = await Promise.all(crates.map(async (crate) => Number((await crate.getAttribute('aria-label'))!.match(/\d+/)![0])));
  const add = loads[0]! + loads[1]!;
  for (const load of loads) await page.getByRole('button', { name: `Pluss ${load}` }).click();
  const drive = page.getByRole('button', { name: 'Kjør' });
  await expect(drive).toBeDisabled();
  await page.locator(`[data-square="${from + add + 1}"]`).click();
  await expect(drive).toBeEnabled();
  await drive.click();
  await expect(page.getByText('Det var ikke der.')).toBeVisible();
  await expect(drive).toBeDisabled();
  await expect(page.getByRole('banner')).toContainText('20 kr');
  for (const control of [drive, page.getByRole('button', { name: 'Én fram' }), page.locator('[data-square="1"]')]) await expect(control).toBeInViewport({ ratio: 1 });
  await expectGoodLayout(page);

  // The flag begins where the help stopped, and is counted on from there.
  const lit = await page.locator('[data-lit="true"]').evaluateAll((all) => Math.max(...all.map((one) => Number((one as HTMLElement).dataset.square))));
  expect(lit).toBeLessThan(from + add);
  for (let square = lit; square < from + add; square += 1) await page.getByRole('button', { name: 'Én fram' }).click();
  await drive.click();
  await expect(page.getByText(`${from} + ${loads[0]} + ${loads[1]} = ${from + add}.`)).toBeVisible();
  await expect(page.getByRole('banner')).toContainText('24 kr');
  await expectGoodLayout(page);
  await page.getByRole('button', { name: 'Videre' }).click();
  await expect(page.getByText('Velg pluss eller minus for hver kasse.')).toBeVisible();
  await expect(page.getByLabel(/^Du står på/)).not.toHaveText('1');
  await expectGoodLayout(page);
  expect(problems).toEqual([]);
});
