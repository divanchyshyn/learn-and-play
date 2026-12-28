import { expect, test } from '@playwright/test';
import { missingLength, openExample } from './demo';

test('draws the scene, and changes it when a piece is placed', async ({ page }) => {
  const problems = await openExample(page);
  const answer = await missingLength(page);
  const canvas = page.locator('canvas');
  await expect(canvas).toBeVisible();

  // The scene stands still, so two equal pictures mean that it is ready.
  const settled = async (): Promise<string> => {
    let last = '';
    await expect(async () => {
      const now = (await canvas.screenshot()).toString('base64');
      const same = now === last;
      last = now;
      expect(same).toBe(true);
    }).toPass({ intervals: [500], timeout: 30_000 });
    return last;
  };
  const before = await settled();
  await page.keyboard.type(String(answer + 1));
  await page.keyboard.press('Enter');
  await expect(page.getByText('1 m for langt.')).toBeVisible();
  expect(await settled()).not.toBe(before);

  // Leaving frees the canvas.
  await page.getByRole('link', { name: 'Til basen' }).click();
  await expect(canvas).toHaveCount(0);
  expect(problems).toEqual([]);
});
