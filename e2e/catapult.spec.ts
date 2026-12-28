import { expect, test } from '@playwright/test';
import { expectGoodLayout, watch } from './checks';

test('shoots too short, then hits the containers', async ({ page, baseURL }) => {
  const problems = watch(page, baseURL!);
  // Only numbers that make up 10 and 20, so the winch always holds some metres.
  await page.addInitScript(() => {
    if (localStorage.getItem('learnAndPlay:progress')) return;
    const switches = { plus20: false, minus20: false };
    localStorage.setItem('learnAndPlay:progress', JSON.stringify({ app: 'learn-and-play', version: 1, progress: { kroner: 20, switches } }));
  });
  await page.goto('/');
  await page.getByRole('link', { name: 'Katapulten' }).click();
  const question = page.getByText(/Vinsjen står på/);
  await expect(question).toBeVisible();
  await expectGoodLayout(page);
  const [held, target] = (await question.innerText()).match(/\d+/g)!.map(Number) as [number, number];

  await page.keyboard.press('0');
  await page.getByRole('button', { name: 'Skyt' }).click();
  await expect(page.getByText(`Skuddet landet på ${held} m. ${target - held} m for kort.`)).toBeVisible();
  await page.getByRole('button', { name: 'Hjelp' }).click();
  await expectGoodLayout(page);
  for (const digit of String(target - held)) await page.getByRole('button', { name: digit, exact: true }).click();
  await page.getByRole('button', { name: 'Skyt' }).click();
  await expect(page.getByText(`Treff! ${held} + ${target - held} = ${target}`)).toBeVisible();
  await expect(page.getByRole('banner')).toContainText('25 kr');
  await page.keyboard.press('Enter');
  await expect(page.getByText('skudd 2 av 5')).toBeVisible();
  expect(problems).toEqual([]);
});
