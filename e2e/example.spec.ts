import { expect, test } from '@playwright/test';
import { expectGoodLayout } from './checks';
import { missingLength, openExample } from './demo';

test('plays the example game without 3D: a mistake, then the answer', async ({ page }) => {
  const problems = await openExample(page);
  const answer = await missingLength(page);
  await expectGoodLayout(page);

  const press = async (number: number) => {
    for (const digit of String(number)) await page.getByRole('button', { name: digit, exact: true }).click();
    await page.getByRole('button', { name: 'Klar' }).click();
  };
  await press(answer + 2);
  await expect(page.getByText('2 m for langt.')).toBeVisible();
  await press(answer);
  await expect(page.getByText('Røret passer.')).toBeVisible();
  await expect(page.getByRole('banner')).toContainText('25 kr');
  expect(problems).toEqual([]);
});
