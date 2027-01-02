import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { expectGoodLayout, watch } from './checks';
import { choose, fill, rightFish, wrongFish } from './scale';

const purse = async (page: Page): Promise<number> => parseInt((await page.getByRole('banner').innerText()).match(/(\d+)\s*kr/)![1]!, 10);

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
  // Half the pay, which is more when the catch has more than one sum in it.
  await expect.poll(() => purse(page)).toBeGreaterThan(20);
  const earned = await purse(page);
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
  // Nothing for what the game did.
  expect(await purse(page)).toBe(earned);
  expect(problems).toEqual([]);
});

test('a key that is held down gives one answer, and never goes on by itself', async ({ page }) => {
  await page.goto('/games/fishing/');
  const right = await rightFish(page);
  const give = page.getByRole('button', { name: /^(Lever fangsten|Slipp fisken)$/ });
  for (const taken of [wrongFish(right), right]) {
    await choose(page, taken);
    await give.focus();
    // Every one after the first is a repeat.
    for (let i = 0; i < 40; i += 1) {
      await page.keyboard.down('Enter');
      await page.waitForTimeout(30);
    }
    await page.keyboard.up('Enter');
    await expect(page.getByText(taken === right ? /^Akkurat!/ : /^For (lite|mye)\.$/)).toBeVisible();
  }
});
