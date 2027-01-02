import { expect } from '@playwright/test';
import type { Page } from '@playwright/test';

/** The fish to take in Tallfiske, or how many to let go when they are equal. Worked out from what the page says, as a player does. */
export type Taken = { fish: readonly number[] } | { gone: number };

const fishOf = (page: Page) => page.getByRole('group', { name: 'Fisk' }).getByRole('button');

/** An answer that is right, for the orders a new player can get: with a crate, without one, and too many fish. */
export async function rightFish(page: Page): Promise<Taken> {
  const question = page.getByText(/Havna vil ha/);
  await expect(question).toBeVisible();
  const [first, second] = (await question.innerText()).match(/\d+/g)!.map(Number) as [number, number?];
  if (second !== undefined && (await fishOf(page).count()) === 0) return { gone: first - (await wanted(page)) };
  const weights = (await fishOf(page).allInnerTexts()).map((text) => parseInt(text, 10));
  const needed = second === undefined ? first : Math.abs(second - first);
  const sets = Array.from({ length: 2 ** weights.length }, (_, set) => weights.map((_, i) => i).filter((i) => set & (1 << i)));
  return { fish: sets.find((set) => set.reduce((sum, i) => sum + weights[i]!, 0) === needed)! };
}
const wanted = async (page: Page): Promise<number> => Number((await page.getByText(/Havna vil ha/).innerText()).match(/vil ha (\d+) kg/)![1]);

/** Something that is wrong. */
export const wrongFish = (right: Taken): Taken => ('gone' in right ? { gone: right.gone + 1 } : { fish: right.fish.length > 1 ? right.fish.slice(0, 1) : [right.fish[0] === 0 ? 1 : 0] });

/** Makes the answer, whatever is chosen already, and lets the scale weigh it. */
export async function fill(page: Page, taken: Taken): Promise<void> {
  await choose(page, taken);
  if ('gone' in taken) await page.keyboard.press('Enter');
  else await page.getByRole('button', { name: /^(Lever fangsten|Slipp fisken)$/ }).click();
}

/** Makes the answer, and does not give it. */
export async function choose(page: Page, taken: Taken): Promise<void> {
  if ('gone' in taken) {
    await page.keyboard.type(String(taken.gone));
    return;
  }
  for (const [i, button] of (await fishOf(page).all()).entries()) {
    if (((await button.getAttribute('aria-pressed')) === 'true') !== taken.fish.includes(i)) await button.click();
  }
}
