import { expect, test } from '@playwright/test';
import { expectGoodLayout, watch } from './checks';

test('misses a square, finds the right one, and gets the turn back from the computer', async ({ page, baseURL }) => {
  const problems = watch(page, baseURL!);
  await page.goto('/');
  await page.getByRole('link', { name: 'Slanger og stiger' }).click();
  await expect(page.getByText('Først til 20 vinner.')).toBeVisible();
  await expectGoodLayout(page);
  await page.getByRole('button', { name: 'Mot maskinen' }).click();
  await expectGoodLayout(page);

  await page.getByRole('button', { name: /^Pluss/ }).first().click();
  const sum = page.getByLabel('Regnestykke');
  const [from, add] = (await sum.innerText()).match(/\d+/g)!.map(Number) as [number, number];
  const press = async (square: number) => {
    for (const digit of String(square)) await page.getByRole('button', { name: digit, exact: true }).click();
    await page.getByRole('button', { name: 'Klar' }).click();
  };
  await press(from + add + 1);
  await expect(page.getByText(`${from + add + 1} er 1 for mye. Følg sporet.`)).toBeVisible();
  await expectGoodLayout(page);
  await press(from + add);
  await expect(page.getByText(/^Blå: 1 /)).toBeVisible();
  await expect(page.getByText('Velg pluss eller minus.')).toBeVisible();
  await expect(page.getByRole('banner')).toContainText('25 kr');
  await expect(sum).not.toHaveText('1');
  expect(problems).toEqual([]);
});
