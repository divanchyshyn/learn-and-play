import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { expectGoodLayout, watch } from './checks';

/** Whether a clue of the first level is true for a number with two digits. */
function isTrue(clue: string, n: number): boolean {
  const [a, b] = [Math.floor(n / 10), n % 10];
  const value = (term: string): number => (term === 'A' ? a : term === 'B' ? b : Number(term));
  if (clue === 'Partall' || clue === 'Oddetall') return (n % 2 === 0) === (clue === 'Partall');
  const between = clue.match(/^Mellom (\d+) og (\d+)$/);
  if (between) return n > Number(between[1]) && n < Number(between[2]);
  const places = clue.match(/^(Tierne|Enerne) er (én|\d) mer enn/);
  if (places) return (places[1] === 'Tierne' ? a - b : b - a) === (places[2] === 'én' ? 1 : Number(places[2]));
  const [left, sign, right, , result] = clue.split(' ') as [string, string, string, string, string];
  return (sign === '+' ? value(left) + value(right) : value(left) - value(right)) === value(result);
}

async function clues(page: Page): Promise<string[]> {
  return (await page.getByRole('list', { name: 'Ledetråder' }).getByRole('listitem').allInnerTexts()).map((text) => text.trim());
}

test('misses twice and gets the board, then finds the code that opens the door', async ({ page, baseURL }) => {
  const problems = watch(page, baseURL!);
  await page.goto('/');
  await page.getByRole('link', { name: 'Hvelvet' }).click();
  await expect(page.getByText('Finn koden.')).toBeVisible();
  await expectGoodLayout(page);
  const all = await clues(page);
  const right = Array.from({ length: 100 }, (_, n) => n).filter((n) => all.every((clue) => isTrue(clue, n)));
  expect(right).toHaveLength(1);
  const code = String(right[0]).padStart(2, '0');

  const wrong = (by: number) => `${code[0]}${(Number(code[1]) + by) % 10}`;
  await page.keyboard.type(wrong(1));
  await page.getByRole('button', { name: 'Åpne' }).click();
  await expect(page.getByText('Det passer ikke ennå.')).toBeVisible();
  await page.keyboard.type(wrong(2));
  await page.getByRole('button', { name: 'Åpne' }).click();
  await expect(page.getByRole('img', { name: /Tavla viser/ })).toBeVisible();
  await expectGoodLayout(page);

  await page.keyboard.type(code);
  await page.getByRole('button', { name: 'Åpne' }).click();
  await expect(page.getByText(`Døra er åpen! Koden er ${code}.`)).toBeVisible();
  await expect(page.getByRole('banner')).not.toContainText(/\b20 kr/);
  await expectGoodLayout(page);
  await page.getByRole('button', { name: 'Videre' }).click();
  await expect(page.getByText('dør 2 av 3')).toBeVisible();
  expect(problems).toEqual([]);
});
