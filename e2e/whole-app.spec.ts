import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { expectGoodLayout, watch } from './checks';

const purse = async (page: Page): Promise<number> => parseInt((await page.getByRole('banner').innerText()).match(/(\d+)\s*kr/)![1]!, 10);
const home = (page: Page) => page.getByRole('banner').getByRole('link', { name: 'Til basen' }).click();

/** Delivers the first catch in Tallfiske, right at once. */
async function fish(page: Page): Promise<void> {
  await page.getByRole('link', { name: 'Tallfiske' }).click();
  const goal = Number((await page.getByText(/^Havna vil ha akkurat/).innerText()).match(/\d+/)![0]);
  const all = page.getByRole('group', { name: 'Fisk' }).getByRole('button');
  const weights = (await all.allInnerTexts()).map((text) => parseInt(text, 10));
  const right = Array.from({ length: 2 ** weights.length }, (_, set) => weights.map((_, i) => (set & (1 << i)) !== 0))
    .find((set) => weights.reduce((sum, n, i) => sum + (set[i] ? n : 0), 0) === goal)!;
  for (const [i, wanted] of right.entries()) {
    if (((await all.nth(i).getAttribute('aria-pressed')) === 'true') !== wanted) await all.nth(i).click();
  }
  await page.getByRole('button', { name: 'Lever fangsten' }).click();
  await expect(page.getByText(/^Akkurat!/)).toBeVisible();
  await home(page);
}

/** Buys the first part in the list, or says no when it costs too much. */
async function buy(page: Page): Promise<boolean> {
  await page.getByRole('link', { name: 'Verkstedet' }).click();
  const part = page.locator('main ul button').first();
  await expect(part).toBeVisible();
  // It says how the price is made: `9 + 8 kr`, `4 × 5 kr` or `80 − 62 kr`.
  const [, a, sign, b] = (await part.innerText()).match(/(\d+)(?: ([+×−]) (\d+))?\s*kr/)!;
  const [x, y] = [Number(a), Number(b)];
  const price = sign === '+' ? x + y : sign === '×' ? x * y : sign === '−' ? x - y : x;
  const before = await purse(page);
  if (price <= before) {
    await part.click();
    for (let left = price; left > 0;) {
      const value = [100, 50, 20, 10, 5, 1].find((coin) => coin <= left)!;
      const give = page.getByRole('button', { name: `Legg ${value} kr`, exact: true });
      const next = (await give.count()) > 0 && (await give.isEnabled()) ? value : 1;
      await page.getByRole('button', { name: `Legg ${next} kr`, exact: true }).click();
      left -= next;
    }
    await page.getByRole('button', { name: 'Betal' }).click();
    await expect(page.getByText(/er på plass\./)).toBeVisible();
    expect(await purse(page)).toBe(before - price);
  }
  await home(page);
  return price <= before;
}

test('a new player opens every page, earns, builds, and finds it all again', async ({ page, baseURL }) => {
  test.slow();
  const problems = watch(page, baseURL!);
  await page.goto('/');
  const places = page.getByRole('main').getByRole('listitem');
  await expect(places.last()).toHaveText('For voksne');
  const games = (await places.allInnerTexts()).slice(1, -1);
  expect(games.length).toBeGreaterThanOrEqual(6);
  for (const game of games) {
    await page.getByRole('link', { name: game, exact: true }).click();
    await expect(page).toHaveTitle(`${game} – Lek og lær`);
    await expect(page.getByRole('main').getByRole('button').first()).toBeVisible();
    await expectGoodLayout(page);
    await home(page);
  }

  let built = 0;
  for (let visits = 0; built < 3; visits += 1) {
    expect(visits, 'a part takes far too long to earn').toBeLessThan(12);
    if (await buy(page)) built += 1;
    else {
      const before = await purse(page);
      await fish(page);
      expect(await purse(page)).toBeGreaterThan(before);
    }
  }

  const left = await purse(page);
  await page.getByRole('link', { name: 'For voksne' }).click();
  await expect(page.getByText(new RegExp(`^Her og nå: ${left} kr, [1-9]\\d* løste regnestykker`))).toBeVisible();
  await page.goto('/workshop/');
  await expect(page.getByText(/^Montert: [^,]+, [^,]+ og [^,]+\.$|^Montert: [^,]+, [^,]+, [^,]+\.$/)).toBeVisible();
  expect(await purse(page)).toBe(left);
  expect(problems).toEqual([]);
});
