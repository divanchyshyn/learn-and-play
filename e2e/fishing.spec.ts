import { expect, test } from '@playwright/test';
import { expectGoodLayout, watch } from './checks';
import { fill, rightFish, wrongFish } from './scale';

test('gives help after a wrong catch, and does it itself after the second', async ({ page, baseURL }) => {
  const problems = watch(page, baseURL!);
  await page.goto('/');
  await page.getByRole('link', { name: 'Tallfiske' }).click();
  const first = await rightFish(page);
  await expectGoodLayout(page);
  await fill(page, wrongFish(first));
  await expect(page.getByText(/^For (lite|mye)\.$/)).toBeVisible();
  await expect(page.getByRole('img', { name: /\?|er på plass|i alt|er \d+\./ }).first()).toBeVisible();
  await expectGoodLayout(page);
  await fill(page, first);
  await expect(page.getByText(/^Akkurat!/)).toBeVisible();
  await expect(page.getByRole('banner')).toContainText('23 kr');
  await page.keyboard.press('Enter');

  await expect(page.getByText('fangst 2 av 4')).toBeAttached();
  const second = await rightFish(page);
  await fill(page, wrongFish(second));
  await expect(page.getByText(/^For (lite|mye)\.$/)).toBeVisible();
  await fill(page, wrongFish(second));
  await expect(page.getByText('Slik gjør du det.')).toBeVisible();
  await expectGoodLayout(page);
  await expect(page.getByRole('button', { name: 'Videre' })).toHaveAttribute('aria-disabled', 'false');
  await page.keyboard.press('Enter');
  await expect(page.getByText('fangst 3 av 4')).toBeAttached();
  await expect(page.getByRole('banner')).toContainText('23 kr');
  expect(problems).toEqual([]);
});
