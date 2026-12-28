import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { expectGoodLayout, watch } from './checks';

/** Whether a clue such as `A + B = 12` is true for two digits. */
function isTrue(clue: string, a: number, b: number): boolean {
  const value = (term: string): number => (term === 'A' ? a : term === 'B' ? b : Number(term));
  const parity = clue.match(/^([AB]) er (partall|oddetall)$/);
  if (parity) return value(parity[1]!) % 2 === (parity[2] === 'partall' ? 0 : 1);
  const [left, sign, right, , result] = clue.split(' ') as [string, string, string, string, string];
  if (sign === '>') return value(left) > value(right);
  return (sign === '+' ? value(left) + value(right) : value(left) - value(right)) === value(result);
}

async function clues(page: Page): Promise<string[]> {
  return (await page.getByRole('list', { name: 'Ledetråder' }).getByRole('listitem').allInnerTexts()).map((text) => text.trim());
}

test('tries a wrong code, then finds the one that opens the door', async ({ page, baseURL }) => {
  const problems = watch(page, baseURL!);
  await page.goto('/');
  await page.getByRole('link', { name: 'Hvelvet' }).click();
  await expect(page.getByText('Finn koden.')).toBeVisible();
  await expectGoodLayout(page);
  const all = await clues(page);
  const codes = Array.from({ length: 100 }, (_, n) => [Math.floor(n / 10), n % 10] as const);
  const right = codes.filter(([a, b]) => all.every((clue) => isTrue(clue, a, b)));
  expect(right).toHaveLength(1);
  const [a, b] = right[0]!;

  await page.keyboard.type(`${a}${(b + 1) % 10}`);
  await page.getByRole('button', { name: 'Åpne' }).click();
  await expect(page.getByText(/lamper lyser/)).toBeVisible();
  await expectGoodLayout(page);
  await page.getByRole('group', { name: 'Hjul B' }).getByRole('button', { name: 'Ned' }).click();
  await page.getByRole('button', { name: 'Åpne' }).click();
  await expect(page.getByText(`Døra er åpen! Koden er ${a}${b}.`)).toBeVisible();
  await expect(page.getByRole('banner')).not.toContainText(/\b20 kr/);
  await page.keyboard.press('Enter');
  await expect(page.getByText('dør 2 av 3')).toBeVisible();
  expect(problems).toEqual([]);
});
