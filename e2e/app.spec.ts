import { gzipSync } from 'node:zlib';
import { expect, test } from '@playwright/test';
import { expectGoodLayout, watch } from './checks';

test('walks through the site, and nothing comes from another site', async ({ page, baseURL }) => {
  const problems = watch(page, baseURL!);
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Basen' })).toBeVisible();
  await expectGoodLayout(page);

  await page.getByRole('link', { name: 'Verkstedet' }).click();
  await expect(page).toHaveURL('/workshop/');
  await expect(page).toHaveTitle('Verkstedet – Lek og lær');
  await expect(page.getByRole('button', { name: /^Motor/ })).toBeVisible();
  await expect(page.getByRole('main')).toBeFocused();
  await expectGoodLayout(page);

  await page.goBack();
  await page.getByRole('link', { name: 'For voksne' }).click();
  await expect(page.getByRole('heading', { name: 'For voksne' })).toBeVisible();

  await page.getByRole('button', { name: 'Slå av lyd' }).click();
  await page.reload();
  await expect(page.getByRole('heading', { name: 'For voksne' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Slå på lyd' })).toBeVisible();

  await page.goto('/games/not-built-yet/');
  await page.getByRole('main').getByRole('link', { name: 'Til basen' }).click();
  await expect(page.getByRole('heading', { name: 'Basen' })).toBeVisible();
  expect(problems).toEqual([]);
});

test('leaves the development page and its kroner out of the site', async ({ page }) => {
  await page.goto('/dev/');
  await expect(page.getByRole('heading', { name: 'Her er det tomt' })).toBeVisible();
  await expect(page.getByRole('button', { name: /^\+50/ })).toHaveCount(0);
});

test('loads at most 200 KB before anything 3D', async ({ page }) => {
  const sizes: Promise<number>[] = [];
  page.on('response', (response) => sizes.push(response.body().then((body) => gzipSync(body).length)));
  await page.goto('/', { waitUntil: 'networkidle' });
  const total = (await Promise.all(sizes)).reduce((sum, size) => sum + size, 0);
  console.log(`First load: ${(total / 1000).toFixed(1)} KB compressed`);
  expect(total).toBeLessThan(200_000);
});
