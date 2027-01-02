import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { expectGoodLayout, watch } from './checks';

const save = (page: Page, switches: Record<string, boolean>) => page.addInitScript((given) => {
  if (localStorage.getItem('learnAndPlay:progress')?.includes('switches')) return;
  localStorage.setItem('learnAndPlay:progress', JSON.stringify({ app: 'learn-and-play', version: 1, progress: { kroner: 20, switches: given, shifts: { jobs: 0 } } }));
}, switches);

test('shoots too short, gets help, and hits the containers', async ({ page, baseURL }) => {
  const problems = watch(page, baseURL!);
  // Only numbers that make up 10 and 20, so the winch always holds some metres.
  await save(page, { plus20: false, minus20: false, line20: false });
  await page.goto('/');
  await page.getByRole('link', { name: 'Katapulten' }).click();
  const question = page.getByText(/Vinsjen står på/);
  await expect(question).toBeVisible();
  await expectGoodLayout(page);
  const [held, target] = (await question.innerText()).match(/\d+/g)!.map(Number) as [number, number];

  await page.keyboard.press('0');
  await page.getByRole('button', { name: 'Skyt' }).click();
  await expect(page.getByText('For kort.')).toBeVisible();
  await expectGoodLayout(page);
  for (const digit of String(target - held)) await page.getByRole('button', { name: digit, exact: true }).click();
  await page.getByRole('button', { name: 'Skyt' }).click();
  await expect(page.getByText(`Treff! ${held} + ${target - held} = ${target}`)).toBeVisible();
  await expect(page.getByRole('banner')).toContainText('23 kr');
  await page.keyboard.press('Enter');
  await expect(page.getByText('skudd 2 av 4')).toBeAttached();
  expect(problems).toEqual([]);
});

test('finds a number on a line, by touch and with the keys', async ({ page, baseURL }) => {
  const problems = watch(page, baseURL!);
  await save(page, { bonds20: false, plus20: false, minus20: false, line20: true });
  await page.goto('/games/catapult/');
  const question = page.getByText(/^Sett siktet der/);
  await expect(question).toBeVisible();
  const target = Number((await question.innerText()).match(/\d+/)![0]);
  const aim = page.getByRole('slider', { name: 'Siktet, fra 0 til 20' });
  const fire = page.getByRole('button', { name: 'Skyt' });
  await expect(fire).toBeDisabled();

  // At the far end from the target.
  const track = (await aim.boundingBox())!;
  await page.mouse.click(target > 10 ? track.x + 26 : track.x + track.width - 26, track.y + track.height / 2);
  await expectGoodLayout(page);
  await fire.click();
  await expect(page.getByText(target > 10 ? 'For kort.' : 'For langt.')).toBeVisible();
  await expectGoodLayout(page);
  await aim.focus();
  await page.keyboard.press('Home');
  for (let i = 0; i < 2 * target; i += 1) await page.keyboard.press('ArrowRight');
  await fire.click();
  await expect(page.getByText(`Treff! Der er ${target}.`)).toBeVisible();
  await expectGoodLayout(page);
  expect(problems).toEqual([]);
});
