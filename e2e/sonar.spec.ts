import { expect, test } from '@playwright/test';
import { expectGoodLayout, watch } from './checks';

test('looks in the wrong square, and then finds the wreck', async ({ page, baseURL }) => {
  const problems = watch(page, baseURL!);
  await page.goto('/');
  await page.getByRole('link', { name: 'Ekkoloddet' }).click();
  // A new player begins with a letter and a number.
  const question = page.getByText(/^Senk sonaren i [A-E][1-5]\.$/);
  await expect(question).toBeVisible();
  await expectGoodLayout(page);
  const [, letter, number] = (await question.innerText()).match(/ i ([A-E])([1-5])/)!;
  const right = { x: letter!.charCodeAt(0) - 65, y: Number(number) - 1 };
  const wrong = { x: right.x, y: (right.y + 2) % 5 };

  // Without 3D the chart is drawn flat: 5 squares, with 0.6 of a square around them.
  const chart = page.locator('main svg[viewBox^="-0.6"]');
  const box = (await chart.boundingBox())!;
  const square = box.width / 6.2;
  expect(square).toBeGreaterThanOrEqual(40);
  const press = ({ x, y }: { x: number; y: number }) => chart.click({ position: { x: (x + 1.1) * square, y: box.height - (y + 1.1) * square } });
  const lower = page.getByRole('button', { name: 'Senk sonaren' });
  await expect(lower).toBeDisabled();
  await press(wrong);
  await lower.click();
  await expect(page.getByText('Det var ikke der.')).toBeVisible();
  await expect(page.getByText(`Her er ${letter}. Finn ${number}.`).last()).toBeVisible();
  await expectGoodLayout(page);

  // The second time with the keys: they begin in A1.
  for (let i = 0; i < right.x; i += 1) await page.keyboard.press('ArrowRight');
  for (let i = 0; i < right.y; i += 1) await page.keyboard.press('ArrowUp');
  if (right.x + right.y === 0) await page.keyboard.press('ArrowLeft');
  await lower.click();
  await expect(page.getByText(/^Vi fant /)).toBeVisible();
  await expect(page.getByRole('banner')).toContainText('23 kr');
  await page.keyboard.press('Enter');
  await expect(page.getByText('vrak 2 av 4')).toBeVisible();
  expect(problems).toEqual([]);
});
