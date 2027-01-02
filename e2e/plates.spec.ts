import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { expectGoodLayout, watch } from './checks';

const plates = (page: Page) => page.getByRole('button', { name: /^Plate \d\./ });

/** Whether a plate belongs in the crate, from the question and from what the plate says to a screen reader. */
function fits(question: string, plate: string): boolean {
  const corners = Number(/(\d) hjørner/.exec(plate)?.[1] ?? 0);
  const sides = (/sidene: ([\d, ]+)/.exec(plate)?.[1] ?? '').split(', ').map(Number);
  const equal = Math.max(...sides) - Math.min(...sides) <= 1;
  if (question.includes('uten hjørner')) return corners === 0;
  if (question.includes('tre like lange')) return corners === 3 && equal;
  // The harder sorts come later than this test plays. A plate does not say which of its corners is square.
  if (question.includes('et rett hjørne')) throw new Error('Too early for this one');
  if (question.includes('trekantene')) return corners === 3;
  if (question.includes('kvadratene')) return plate.includes('alle rette') && equal;
  if (/rektanglene|bare rette/.test(question)) return plate.includes('alle rette');
  if (question.includes('like lange')) return corners === 4 && equal;
  return corners === ['fire', 'fem', 'seks', '', 'åtte'].findIndex((word) => word !== '' && question.includes(`${word} hjørner`)) + 4;
}

/** Chooses exactly these plates, whatever was chosen before, and answers. */
async function answer(page: Page, wanted: readonly boolean[]): Promise<void> {
  for (const [i, choose] of wanted.entries()) {
    const plate = plates(page).nth(i);
    if ((await plate.getAttribute('aria-pressed') === 'true') !== choose) await plate.click();
  }
  await page.getByRole('button', { name: 'Klar' }).click();
}

test('plays a whole level without 3D: right, after a mistake, and after two', async ({ page, baseURL }) => {
  const problems = watch(page, baseURL!);
  await page.goto('/games/plates/');
  const next = page.getByRole('button', { name: 'Videre' });
  const status = page.getByRole('main').getByRole('status').first();

  for (const misses of [0, 1, 2, 0]) {
    await expect(plates(page).first()).toBeEnabled();
    await expectGoodLayout(page);
    for (const part of [plates(page).first(), plates(page).last(), page.getByRole('button', { name: 'Klar' })]) await expect(part).toBeInViewport({ ratio: 1 });
    // A new player begins with the names of shapes.
    const question = await page.getByText(/^Legg alle .* i kassa\.$/).innerText();
    const labels = await plates(page).evaluateAll((all) => all.map((one) => one.getAttribute('aria-label')!));
    const right = labels.map((label) => fits(question, label));
    expect(right).toContain(true);
    const other = right.indexOf(false);
    if (misses > 0) {
      await answer(page, right.with(other, true));
      await expect(status).toContainText('Hjørnene er merket.');
      await expectGoodLayout(page);
    }
    await answer(page, misses > 1 ? right.with(right.indexOf(true), false) : right);
    if (misses > 1) await expect(status).toContainText('Slik gjør du det.');
    else await expect(page.getByText('Alle er i kassa.')).toBeVisible();
    await expect(next).toHaveAttribute('aria-disabled', 'false');
    await next.click();
  }
  await expect(page.getByText('Nivå 2, oppgave 1 av 4')).toBeVisible();
  // 6 kr alone, half of it after a mistake, and nothing when the game did it.
  await expect(page.getByRole('banner')).toContainText('35 kr');
  expect(problems).toEqual([]);
});
