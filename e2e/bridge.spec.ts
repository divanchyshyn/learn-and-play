import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { expectGoodLayout, watch } from './checks';

const beams = (page: Page) => page.getByRole('group', { name: 'Bjelker' }).getByRole('button');

/** What fits, for the bridges a new player can get. Worked out from what the page says, as a player does. */
async function fitting(page: Page): Promise<{ beams: number[] } | { off: number }> {
  const question = page.getByText(/^Åpningen er/);
  await expect(question).toBeVisible();
  const [gap, other = 0] = (await question.innerText()).match(/\d+/g)!.map(Number) as [number, number?];
  if (await beams(page).count() === 0) return { off: other - gap };
  const lengths = (await beams(page).allInnerTexts()).map((text) => parseInt(text, 10));
  const sets = Array.from({ length: 2 ** lengths.length }, (_, set) => lengths.map((_, i) => i).filter((i) => set & (1 << i)));
  return { beams: sets.find((set) => set.reduce((sum, i) => sum + lengths[i]!, other) === gap)! };
}

async function lay(page: Page, choice: { beams: number[] } | { off: number }): Promise<void> {
  if ('off' in choice) {
    await page.keyboard.type(String(choice.off));
    await page.keyboard.press('Enter');
    return;
  }
  for (const [i, button] of (await beams(page).all()).entries()) {
    if (((await button.getAttribute('aria-pressed')) === 'true') === choice.beams.includes(i)) continue;
    await button.focus();
    await page.keyboard.press('Enter');
  }
  await page.getByRole('button', { name: 'Legg brua' }).click();
}

test('gives help after a bridge that does not fit, and lays it itself after the second', async ({ page, baseURL }) => {
  const problems = watch(page, baseURL!);
  await page.goto('/');
  await page.getByRole('link', { name: 'Brua' }).click();
  const wrong = (right: Awaited<ReturnType<typeof fitting>>) => ('off' in right ? { off: right.off + 1 } : { beams: [right.beams.includes(0) && right.beams.length === 1 ? 1 : 0] });
  const first = await fitting(page);
  await expectGoodLayout(page);
  await lay(page, wrong(first));
  await expect(page.getByText(/^For (kort|langt)\.$/)).toBeVisible();
  await expectGoodLayout(page);
  await lay(page, first);
  await expect(page.getByText(/^Den holder! /)).toBeVisible();
  await expect(page.getByRole('banner')).toContainText('23 kr');
  await page.keyboard.press('Enter');

  await expect(page.getByText('bru 2 av 4')).toBeAttached();
  const second = wrong(await fitting(page));
  await lay(page, second);
  await expect(page.getByText(/^For (kort|langt)\.$/)).toBeVisible();
  await lay(page, second);
  await expect(page.getByText('Slik gjør du det.')).toBeVisible();
  await expectGoodLayout(page);
  await expect(page.getByRole('button', { name: 'Videre' })).toHaveAttribute('aria-disabled', 'false');
  await page.keyboard.press('Enter');
  await expect(page.getByText('bru 3 av 4')).toBeAttached();
  await expect(page.getByRole('banner')).toContainText('23 kr');
  expect(problems).toEqual([]);
});
