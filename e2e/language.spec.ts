import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { expectGoodLayout, watch } from './checks';

const GAMES = ['catapult', 'bridge', 'rover', 'vault', 'fishing', 'snakes-and-ladders'];
const NORWEGIAN = /[æøåÆØÅ]|\b(og|er|på|til|av|en|et|det|som|ikke|velg|hjelp|neste|pluss|ganger|hvor|havna|bare|nivå)\b/i;

/** Every word on the page, also those that are only for a screen reader. */
const wordsOn = (page: Page): Promise<string> => page.evaluate(() => [
  document.title,
  document.body.innerText,
  // The switch is meant to be in the other language.
  ...[...document.querySelectorAll('[aria-label]:not([lang])')].map((element) => element.getAttribute('aria-label')),
].join('\n'));

async function expectEnglish(page: Page): Promise<void> {
  expect((await wordsOn(page)).split('\n').filter((line) => NORWEGIAN.test(line)), page.url()).toEqual([]);
  await expectGoodLayout(page);
}

test('is Norwegian on a Norwegian device, and remembers English when it is chosen', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('html')).toHaveAttribute('lang', 'nb');
  await expect(page.getByRole('link', { name: 'Verkstedet' })).toBeVisible();
  await page.getByRole('button', { name: 'Switch to English' }).click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await expect(page).toHaveTitle('Learn and Play');
  await page.reload();
  await page.getByRole('link', { name: 'Bridge' }).click();
  await expect(page).toHaveTitle('Bridge – Learn and Play');
  await expect(page.getByRole('main').getByRole('button').first()).toBeVisible();
  await expect(page.getByRole('button', { name: 'Bytt til norsk' })).toHaveCount(0);
  await page.getByRole('banner').getByRole('link', { name: 'To the base' }).click();
  await page.getByRole('button', { name: 'Bytt til norsk' }).click();
  await expect(page.getByRole('link', { name: 'Brua' })).toBeVisible();
});

test.describe('on an English device', () => {
  test.use({ locale: 'en-GB' });

  test('every page is in English, and fits', async ({ page, baseURL }) => {
    test.slow();
    const problems = watch(page, baseURL!);
    for (const address of ['/', '/workshop/', '/grown-ups/', '/no-such-page/']) {
      await page.goto(address);
      await expect(page.locator('html')).toHaveAttribute('lang', 'en');
      await expect(page.getByRole('heading').first()).toBeAttached();
      await expectEnglish(page);
    }
    for (const game of GAMES) {
      await page.goto(`/games/${game}/`);
      const buttons = page.getByRole('main').getByRole('button');
      await expect(buttons.first()).toBeVisible();
      await expectEnglish(page);
      if (game === 'snakes-and-ladders') await page.getByRole('button', { name: 'Two players' }).click();
      else if (await page.getByRole('button', { name: 'Help' }).isEnabled()) await page.getByRole('button', { name: 'Help' }).click();
      await expectEnglish(page);
    }
    expect(problems).toEqual([]);
  });

  test('buys a part, and paints a vehicle', async ({ page }) => {
    await page.goto('/workshop/');
    await page.getByRole('button', { name: /^Engine/ }).click();
    const price = Number((await page.getByText(/^Put down \d+ kr\.$/).innerText()).match(/\d+/)![0]);
    await page.getByRole('button', { name: 'Put down 1 kr', exact: true }).click();
    await page.getByRole('button', { name: 'Pay', exact: true }).click();
    await expect(page.getByText(`${price - 1} kr is missing.`)).toBeVisible();
    await expectEnglish(page);
    for (let i = 1; i < price; i += 1) await page.getByRole('button', { name: 'Put down 1 kr', exact: true }).click();
    await page.getByRole('button', { name: 'Pay', exact: true }).click();
    await expect(page.getByText('The engine is in place.')).toBeVisible();
    await expectEnglish(page);

    await page.evaluate(() => {
      const saved = JSON.parse(localStorage.getItem('learnAndPlay:progress')!) as { progress: object };
      const progress = { ...saved.progress, kroner: 5000, vehicles: { tugboat: { parts: ['engine'], launched: true } } };
      localStorage.setItem('learnAndPlay:progress', JSON.stringify({ ...saved, progress }));
    });
    await page.reload();
    await page.getByRole('button', { name: 'Paint the tugboat' }).click();
    await expect(page.getByText('The tugboat. Choose a colour.')).toBeVisible();
    await expectEnglish(page);
    await page.getByRole('button', { name: /^Red/ }).click();
    await expect(page.getByRole('group', { name: 'The counter' })).toBeVisible();
    await expectEnglish(page);
  });
});
