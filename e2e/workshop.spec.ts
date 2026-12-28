import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { expectGoodLayout, watch } from './checks';

/** Lays coins and notes for an amount, largest first. */
async function lay(page: Page, amount: number): Promise<void> {
  let left = amount;
  for (const value of [20, 10, 5, 1]) {
    for (; left >= value; left -= value) await page.getByRole('button', { name: `Legg ${value} kr`, exact: true }).click();
  }
}

test('buys the first part without 3D: too little, then right, and it is kept', async ({ page, baseURL }) => {
  const problems = watch(page, baseURL!);
  await page.goto('/');
  await page.getByRole('link', { name: 'Verkstedet' }).click();
  const motor = page.getByRole('button', { name: /^Motor/ });
  const price = Number((await motor.innerText()).match(/\d+/)![0]);
  await expectGoodLayout(page);
  await motor.click();
  await lay(page, price - 1);
  await expectGoodLayout(page);
  await page.getByRole('button', { name: 'Betal' }).click();
  await expect(page.getByText('Det mangler 1 kr.')).toBeVisible();
  await page.getByRole('button', { name: 'Hjelp' }).click();
  await expect(page.getByText(`På disken: ${price - 1} kr`)).toBeVisible();
  await expectGoodLayout(page);
  await lay(page, 1);
  await page.getByRole('button', { name: 'Betal' }).click();
  await expect(page.getByText('Motoren er på plass.')).toBeVisible();
  await expect(page.getByRole('banner')).toContainText(`${20 - price} kr`);

  await page.reload();
  await expect(page.getByText('Montert: Motor.')).toBeVisible();
  await expect(motor).toHaveCount(0);
  expect(problems).toEqual([]);
});

test('launches the tugboat with the keyboard alone', async ({ page }) => {
  await page.goto('/workshop/');
  await expect(page.getByRole('button', { name: /^Motor/ })).toBeVisible();
  await page.evaluate(() => {
    const saved = JSON.parse(localStorage.getItem('learnAndPlay:progress')!) as { progress: object };
    const parts = ['engine', 'propeller', 'rudder', 'bollards', 'winch', 'deckhouse', 'funnel', 'wheelhouse', 'fenders', 'mast', 'radar', 'lamps'];
    localStorage.setItem('learnAndPlay:progress', JSON.stringify({ ...saved, progress: { ...saved.progress, vehicles: { tugboat: { parts, launched: false } } } }));
  });
  await page.reload();
  await expect(page.getByRole('button', { name: 'Sjøsett' })).toBeVisible();
  const press = async (name: string) => {
    for (let i = 0; i < 12; i += 1) {
      await page.keyboard.press('Tab');
      if ((await page.evaluate(() => document.activeElement?.textContent)) === name) return page.keyboard.press('Enter');
    }
    throw new Error(`${name} cannot be reached`);
  };
  await press('Sjøsett');
  await expect(page.getByText('Slepebåten flyter.')).toBeVisible();
  await press('Til basen');
  await expect(page.getByRole('heading', { name: 'Basen' })).toBeAttached();
});
