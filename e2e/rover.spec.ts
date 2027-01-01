import { expect, test } from '@playwright/test';
import { expectGoodLayout, watch } from './checks';

/** Every way through three by three tiles from the near left to the far right, with what the battery holds at the end. */
function ways(tiles: readonly string[], start: number): { path: number[]; end: number }[] {
  const found: { path: number[]; end: number }[] = [];
  const walk = (path: number[], charge: number) => {
    const at = path.at(-1)!;
    if (at === 2) found.push({ path, end: charge });
    else for (const next of [at - 3, at + 3, at % 3 < 2 ? at + 1 : -1, at % 3 > 0 ? at - 1 : -1]) {
      if (next < 0 || next > 8 || path.includes(next)) continue;
      const now = charge + (next === 2 ? 0 : Number(tiles[next]!.replace('−', '-')));
      // From an empty battery there is no sum to pay for.
      if (now > 0 && now <= 20) walk([...path, next], now);
    }
  };
  walk([6], start);
  return found;
}

test('arrives with the wrong charge, then with the right one', async ({ page, baseURL }) => {
  const problems = watch(page, baseURL!);
  await page.goto('/');
  await page.getByRole('link', { name: 'Roveren' }).click();
  const question = page.getByText(/^Batteriet er på/);
  await expect(question).toBeVisible();
  await expectGoodLayout(page);
  const [start, goal] = (await question.innerText()).match(/\d+/g)!.map(Number) as [number, number];
  // Without 3D the yard is shown as text.
  const all = ways(await page.getByRole('group', { name: /^En rover/ }).locator('span').allInnerTexts(), start);
  const wrong = all.find(({ end }) => end !== goal)!;
  const right = all.find(({ end }) => end === goal)!;

  const names: Record<number, RegExp> = { [-3]: /^Opp/, 3: /^Ned/, 1: /^Høyre/, [-1]: /^Venstre/ };
  for (const [i, tile] of wrong.path.slice(1).entries()) await page.getByRole('button', { name: names[tile - wrong.path[i]!]! }).click();
  await page.getByRole('button', { name: 'Kjør' }).click();
  await expect(page.getByText(wrong.end < goal ? 'For lite.' : 'For mye.')).toBeVisible();
  await expect(page.getByRole('img', { name: /^Du begynner med/ })).toBeVisible();
  await expectGoodLayout(page);

  for (let i = 1; i < wrong.path.length; i += 1) await page.keyboard.press('Backspace');
  const keys: Record<number, string> = { [-3]: 'ArrowUp', 3: 'ArrowDown', 1: 'ArrowRight', [-1]: 'ArrowLeft' };
  for (const [i, tile] of right.path.slice(1).entries()) await page.keyboard.press(keys[tile - right.path[i]!]!);
  await page.getByRole('button', { name: 'Kjør' }).click();
  await expect(page.getByText(`Akkurat ${goal}!`)).toBeVisible();
  // Half, because it took two tries. A task pays for three of its steps.
  await expect(page.getByRole('banner')).toContainText(`${20 + Math.ceil(2.5 * Math.min(3, right.path.length - 2))} kr`);
  await expectGoodLayout(page);
  await page.getByRole('button', { name: 'Videre' }).click();
  await expect(page.getByText('tur 2 av 3')).toBeVisible();
  expect(problems).toEqual([]);
});
