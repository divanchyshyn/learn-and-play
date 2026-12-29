import { expect, test } from '@playwright/test';
import { watch } from './checks';
import { demo, missingLength, openExample } from './demo';

test('draws the scene, and changes it when a piece is placed', async ({ page }) => {
  const problems = await openExample(page);
  const answer = await missingLength(page);
  const canvas = page.locator('canvas');
  await expect(canvas).toHaveCSS('opacity', '1', { timeout: 60_000 });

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
  await page.getByRole('link', { name: 'For voksne' }).click();
  await expect(canvas).toHaveCount(0);
  expect(problems).toEqual([]);
});

test('opens the workshop from its place in the harbour, and mounts a part', async ({ page }) => {
  test.slow();
  const problems = watch(page, demo);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(demo);
  const canvas = page.locator('canvas');
  await expect(canvas).toHaveCSS('opacity', '1', { timeout: 60_000 });
  // The boat on the slip is in the middle of the picture. One press is enough when the harbour is shown.
  const { x, y, width, height } = (await canvas.boundingBox())!;
  await page.mouse.click(x + width * 0.5, y + height * 0.7);
  const motor = page.getByRole('button', { name: /^Motor/ });
  await expect(motor).toBeVisible({ timeout: 60_000 });

  const price = Number((await motor.innerText()).match(/\d+/)![0]);
  await motor.click();
  for (let i = 0; i < price; i += 1) await page.getByRole('button', { name: 'Legg 1 kr' }).click();
  await page.getByRole('button', { name: 'Betal' }).click();
  await expect(page.getByText('Motoren er på plass.')).toBeVisible({ timeout: 60_000 });
  await expect(page.getByRole('img', { name: /Montert: Motor\./ })).toBeVisible();
  expect(problems).toEqual([]);
});

test('marks a small square first, and chooses it with one more press', async ({ page }) => {
  test.slow();
  const problems = watch(page, demo);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(demo);
  await page.getByRole('link', { name: 'Slanger og stiger' }).click();
  await page.getByRole('button', { name: 'To spillere' }).click();
  await page.getByRole('button', { name: /^Pluss/ }).first().click();
  const canvas = page.locator('canvas');
  await expect(canvas).toHaveCSS('opacity', '1', { timeout: 60_000 });
  const { x, y, width, height } = (await canvas.boundingBox())!;
  const press = () => page.mouse.click(x + width * 0.55, y + height * 0.5);
  const asks = page.getByText(/^Rute \d+\? Trykk en gang til\.$/);
  await expect(async () => {
    await press();
    await expect(asks).toBeVisible({ timeout: 2000 });
  }).toPass({ timeout: 60_000 });
  const square = (await asks.innerText()).match(/\d+/)![0];
  await press();
  // Either it is too much or too little, or the crawler goes there.
  await expect(page.getByText(new RegExp(`^${square} er \\d+ for (lite|mye)|= ${square}\\.`))).toBeVisible({ timeout: 30_000 });
  expect(problems).toEqual([]);
});

test('draws the sea for those who ask for reduced motion', async ({ page }) => {
  const problems = watch(page, demo);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(demo);
  await page.getByRole('link', { name: 'Tallfiske' }).click();
  await expect(page.locator('canvas')).toHaveCSS('opacity', '1', { timeout: 60_000 });
  expect(problems).toEqual([]);
});

test('takes no press before the harbour is in the picture', async ({ page }) => {
  // Presses all the time while the scene loads, as an eager finger does.
  await page.addInitScript(() => {
    const seen = { presses: 0 };
    Object.assign(window, { seen });
    setInterval(() => {
      const canvas = document.querySelector('[data-shown="false"] canvas');
      if (!canvas) return;
      const { x, y, width, height } = canvas.getBoundingClientRect();
      for (const [across, down] of [[0.5, 0.86], [0.5, 0.7], [0.5, 0.5]] as const) {
        const at = { clientX: x + width * across, clientY: y + height * down, bubbles: true };
        const target = document.elementFromPoint(at.clientX, at.clientY);
        target?.dispatchEvent(new PointerEvent('pointerdown', at));
        target?.dispatchEvent(new PointerEvent('pointerup', at));
        target?.dispatchEvent(new MouseEvent('click', at));
        seen.presses += 1;
      }
    }, 0);
  });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(demo);
  await expect(page.locator('canvas')).toHaveCSS('opacity', '1', { timeout: 60_000 });
  expect(await page.evaluate(() => (window as unknown as { seen: { presses: number } }).seen.presses)).toBeGreaterThan(0);
  await expect(page.getByRole('heading', { level: 1, name: 'Basen' })).toBeAttached();
});
