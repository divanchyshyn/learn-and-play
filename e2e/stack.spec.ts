import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { expectGoodLayout, watch } from './checks';

const SQUARES = [0, 1, 2, 3, 4, 5, 6, 7, 8] as const;
/** What the drawing says to a screen reader, square by square. */
const drawn = async (page: Page): Promise<number[]> => {
  const label = await page.getByRole('img', { name: /^Tegning\./ }).getAttribute('aria-label');
  return label!.match(/\d/g)!.map(Number);
};
const square = (page: Page, i: number) => page.getByRole('button', { name: new RegExp(`^Rute ${i + 1}, `) });
const heightOf = async (page: Page, i: number) => Number((await square(page, i).getAttribute('aria-label'))!.at(-1));

async function build(page: Page, heights: readonly number[]): Promise<void> {
  const take = page.getByRole('button', { name: 'Ta av' });
  for (const i of SQUARES) while ((await heightOf(page, i)) < heights[i]!) await square(page, i).click();
  await take.click();
  for (const i of SQUARES) while ((await heightOf(page, i)) > heights[i]!) await square(page, i).click();
  await take.click();
  await page.getByRole('button', { name: 'Klar' }).click();
}

/** The same with one container more in the corner nearest the player, which is always seen. */
const wrong = (heights: readonly number[], more: number) => heights.with(8, (heights[8]! + more) % 4);

test('plays a whole level without 3D: right, after a mistake, and after two', async ({ page, baseURL }) => {
  const problems = watch(page, baseURL!);
  await page.goto('/games/stack/');
  const next = page.getByRole('button', { name: 'Videre' });
  const status = page.getByRole('main').getByRole('status').first();

  for (const misses of [0, 1, 2, 0]) {
    await expect(square(page, 0)).toBeEnabled();
    await expectGoodLayout(page);
    const heights = await drawn(page);
    expect(heights).toHaveLength(9);
    if (misses > 0) {
      await build(page, wrong(heights, 1));
      await expect(status).toContainText('Det er ikke likt.');
      await expect(page.getByRole('img', { name: 'Det nederste laget' })).toBeVisible();
      await expectGoodLayout(page);
      // The drawing is the question: large enough to read beside the help, and larger when it is pressed.
      const drawing = page.getByRole('img', { name: /^Tegning\./ });
      const before = (await drawing.boundingBox())!.width;
      expect(before).toBeGreaterThan(110);
      await page.getByRole('button', { name: 'Større tegning' }).click();
      expect((await drawing.boundingBox())!.width).toBeGreaterThan(before);
      await page.getByRole('button', { name: 'Større tegning' }).click();
      // The help, every square and the buttons fit on the screen together.
      for (const part of [page.getByRole('img', { name: 'Det nederste laget' }), square(page, 0), square(page, 8), page.getByRole('button', { name: 'Klar' })]) await expect(part).toBeInViewport({ ratio: 1 });
    }
    await build(page, misses > 1 ? wrong(heights, 2) : heights);
    if (misses > 1) await expect(status).toContainText('Slik gjør du det.');
    else await expect(page.getByText('Det er helt likt.')).toBeVisible();
    await expect(next).toHaveAttribute('aria-disabled', 'false');
    await next.click();
  }
  await expect(page.getByText('Nivå 2, oppgave 1 av 4')).toBeVisible();
  // 5 kr alone, half of it after a mistake, and nothing when the game did it.
  await expect(page.getByRole('banner')).toContainText('33 kr');
  expect(problems).toEqual([]);
});
