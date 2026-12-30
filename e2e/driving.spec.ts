import { expect, test } from '@playwright/test';
import { watch } from './checks';

/** These run without 3D. The trip itself is in `3d.spec.ts`. */
test('offers no trip without 3D, and an address to one leads back to the base', async ({ page, baseURL }) => {
  const problems = watch(page, baseURL!);
  await page.goto('/');
  await expect(page.getByRole('link', { name: 'Verkstedet' })).toBeVisible();
  await page.evaluate(() => {
    const saved = JSON.parse(localStorage.getItem('learnAndPlay:progress')!) as { progress: object };
    const progress = { ...saved.progress, vehicles: { tugboat: { parts: ['engine'], launched: true } } };
    localStorage.setItem('learnAndPlay:progress', JSON.stringify({ ...saved, progress }));
  });
  await page.reload();
  await expect(page.getByRole('link', { name: 'Verkstedet' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Ut på tur' })).toHaveCount(0);
  await page.goto('/drive/tugboat/');
  await page.getByRole('main').getByRole('link').click();
  await expect(page.getByRole('heading', { name: 'Basen' })).toBeAttached();
  expect(problems).toEqual([]);
});
