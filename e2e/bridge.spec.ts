import { expect, test } from '@playwright/test';
import { expectGoodLayout, watch } from './checks';

test('lays a bridge that is too short, then one that fits', async ({ page, baseURL }) => {
  const problems = watch(page, baseURL!);
  await page.goto('/');
  await page.getByRole('link', { name: 'Brua' }).click();
  const question = page.getByText(/^Åpningen er/);
  await expect(question).toBeVisible();
  await expectGoodLayout(page);
  const gap = Number((await question.innerText()).match(/\d+/)![0]);
  const beams = page.getByRole('group', { name: 'Bjelker' }).getByRole('button');
  const lengths = (await beams.allInnerTexts()).map((text) => parseInt(text, 10));
  const [first, second] = lengths.flatMap((a, i) => lengths.map((b, j) => [i, j, a + b] as const)).find(([i, j, sum]) => i !== j && sum === gap)!;

  await beams.nth(first).click();
  await page.getByRole('button', { name: 'Legg brua' }).click();
  await expect(page.getByText(`Brua er ${lengths[first]} m. ${lengths[second]} m for kort.`)).toBeVisible();
  await page.getByRole('button', { name: 'Hjelp' }).click();
  await expectGoodLayout(page);
  await beams.nth(second).focus();
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: 'Legg brua' }).click();
  await expect(page.getByText(`Den holder! ${lengths[first]} + ${lengths[second]} = ${gap}`)).toBeVisible();
  await expect(page.getByRole('banner')).toContainText('25 kr');
  await page.keyboard.press('Enter');
  await expect(page.getByText('bru 2 av 4')).toBeVisible();
  expect(problems).toEqual([]);
});
