import { expect, test } from '@playwright/test';
import { expectGoodLayout, watch } from './checks';

test('delivers a wrong catch, then one that weighs exactly enough', async ({ page, baseURL }) => {
  const problems = watch(page, baseURL!);
  await page.goto('/');
  await page.getByRole('link', { name: 'Tallfiske' }).click();
  const question = page.getByText(/^Havna vil ha akkurat/);
  await expect(question).toBeVisible();
  await expectGoodLayout(page);
  const goal = Number((await question.innerText()).match(/\d+/)![0]);
  const fish = page.getByRole('group', { name: 'Fisk' }).getByRole('button');
  const weights = (await fish.allInnerTexts()).map((text) => parseInt(text, 10));
  const aboard = await fish.evaluateAll((all) => all.map((button) => button.getAttribute('aria-pressed') === 'true'));

  const sets = Array.from({ length: 2 ** weights.length }, (_, set) => weights.map((_, i) => (set & (1 << i)) !== 0));
  const weigh = (set: readonly boolean[]): number => weights.reduce((sum, n, i) => sum + (set[i] ? n : 0), 0);
  const right = sets.find((set) => weigh(set) === goal)!;
  const wrong = sets.find((set) => weigh(set) > 0 && weigh(set) < goal)!;
  let now = aboard;
  const catchOnly = async (set: boolean[]) => {
    for (const [i, wanted] of set.entries()) if (wanted !== now[i]) await fish.nth(i).click();
    now = set;
  };

  await catchOnly(wrong);
  await page.getByRole('button', { name: 'Lever fangsten' }).click();
  await expect(page.getByText(`Fangsten veier ${weigh(wrong)} kg. ${goal - weigh(wrong)} kg for lite.`)).toBeVisible();
  await page.getByRole('button', { name: 'Hjelp' }).click();
  await expectGoodLayout(page);

  await catchOnly(right);
  await page.getByRole('button', { name: 'Lever fangsten' }).click();
  await expect(page.getByText(/^Akkurat!/)).toBeVisible();
  await expect(page.getByRole('banner')).not.toContainText(/\b20 kr/);
  await page.keyboard.press('Enter');
  await expect(page.getByText('fangst 2 av 4')).toBeVisible();
  expect(problems).toEqual([]);
});
