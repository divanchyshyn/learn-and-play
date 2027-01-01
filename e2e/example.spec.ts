import { expect, test } from '@playwright/test';
import { expectGoodLayout } from './checks';
import { missingLength, openExample } from './demo';

test('plays the example game without 3D: a mistake, then the answer', async ({ page }) => {
  const problems = await openExample(page);
  const answer = await missingLength(page);
  await expectGoodLayout(page);

  const press = async (number: number) => {
    for (const digit of String(number)) await page.getByRole('button', { name: digit, exact: true }).click();
    await page.getByRole('button', { name: 'Klar' }).click();
  };
  const scene = page.getByText(/^\d+ m \+ /);
  const before = (await scene.boundingBox())!;
  await press(answer + 2);
  await expect(page.getByText('For langt.')).toBeVisible();

  // The help, the keys and the scene fit on the screen together.
  const help = page.getByRole('img', { name: /\?|resten/ });
  await expect(help).toBeVisible();
  await expectGoodLayout(page);
  const { height } = page.viewportSize()!;
  for (const part of [help, page.getByRole('button', { name: '0', exact: true }), page.getByRole('button', { name: 'Klar' })]) {
    const box = (await part.boundingBox())!;
    expect(box.y).toBeGreaterThan(0);
    expect(box.y + box.height).toBeLessThanOrEqual(height);
  }
  expect((await help.boundingBox())!.height).toBe(136);
  expect((await scene.boundingBox())!.y).toBeLessThanOrEqual(before.y);

  await press(answer);
  await expect(page.getByText('Røret passer.')).toBeVisible();
  await expect(page.getByRole('banner')).toContainText('23 kr');
  await page.getByRole('button', { name: 'Videre' }).click();
  await expect(page.getByText(/m i alt/)).toBeVisible();
  expect(problems).toEqual([]);
});

test('shows how it is done after the second mistake, and goes on when the player wants to', async ({ page }) => {
  const problems = await openExample(page);
  const answer = await missingLength(page);
  for (const wrong of [answer + 1, answer + 2]) await page.keyboard.type(`${wrong}`).then(() => page.keyboard.press('Enter'));
  const next = page.getByRole('button', { name: 'Videre' });
  await expect(next).toBeFocused();
  await expect(next).toHaveAttribute('aria-disabled', 'true');
  await expectGoodLayout(page);
  await expect(page.getByRole('img').getByText(new RegExp(`= \\d+$`)).last()).toBeVisible();
  await expect(next).toHaveAttribute('aria-disabled', 'false');
  await page.keyboard.press('Enter');
  await expect(page.getByText(/m i alt/)).toBeVisible();
  expect(problems).toEqual([]);
});
