import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { expectGoodLayout, watch } from './checks';
import { GAMES } from './games';

// A new player, as on a device that has never been here.
test.use({ storageState: { cookies: [], origins: [] } });

const gameLinks = (page: Page) => page.getByRole('main').locator('a[href^="/games/"]');
const purse = async (page: Page): Promise<number> => parseInt((await page.getByRole('banner').innerText()).match(/(\d+)\s*kr/)![1]!, 10);

/** Delivers a catch that is too small so many times, a different one each time, and then the right one. */
async function fish(page: Page, misses: number): Promise<void> {
  const question = page.getByText(/^Havna vil ha akkurat/);
  await expect(question).toBeVisible();
  const goal = Number((await question.innerText()).match(/\d+/)![0]);
  const all = page.getByRole('group', { name: 'Fisk' }).getByRole('button');
  const weights = (await all.allInnerTexts()).map((text) => parseInt(text, 10));
  const sets = Array.from({ length: 2 ** weights.length }, (_, set) => weights.map((_, i) => (set & (1 << i)) !== 0));
  const weigh = (set: readonly boolean[]): number => weights.reduce((sum, n, i) => sum + (set[i] ? n : 0), 0);
  const tries = [...sets.filter((set) => weigh(set) > 0 && weigh(set) < goal).slice(0, misses), sets.find((set) => weigh(set) === goal)!];
  for (const set of tries) {
    for (const [i, wanted] of set.entries()) if (((await all.nth(i).getAttribute('aria-pressed')) === 'true') !== wanted) await all.nth(i).click();
    await page.getByRole('button', { name: 'Lever fangsten' }).click();
    await expect(page.getByText(weigh(set) === goal ? /^Akkurat!/ : /for lite\./)).toBeVisible();
  }
}

test('a new player chooses between two places, and the others say why they are closed', async ({ page, baseURL }) => {
  const problems = watch(page, baseURL!);
  await page.goto('/');
  await expect(page.getByRole('img', { name: 'Jobb 1 av 3' })).toBeVisible();
  await expect(gameLinks(page)).toHaveCount(2);
  for (const link of await gameLinks(page).all()) await expect(link).toBeInViewport({ ratio: 1 });
  await expectGoodLayout(page);
  const open = await gameLinks(page).evaluateAll((links) => links.map((link) => link.getAttribute('href')!));

  await page.getByRole('button', { name: 'Stengt nå' }).click();
  await expect(page.getByRole('dialog').getByRole('listitem')).toHaveCount(GAMES.length - 2);
  await expectGoodLayout(page);
  await page.keyboard.press('Escape');

  // An address of a closed place leads to the harbour, which says why. The shift is the same as before.
  const shut = GAMES.find((game) => !open.includes(`/games/${game}/`))!;
  await page.goto(`/games/${shut}/`);
  await expect(page).toHaveURL('/');
  await expect(page.getByRole('main').getByRole('status').first()).toHaveText(/^.+: .+\.$/);
  expect(await gameLinks(page).evaluateAll((links) => links.map((link) => link.getAttribute('href')!))).toEqual(open);

  await gameLinks(page).first().click();
  await expect(page.getByRole('banner').getByRole('img', { name: '0 av 4 oppgaver er gjort' })).toBeVisible();
  await expectGoodLayout(page);
  expect(problems).toEqual([]);
});

test('the last job ends, the shift pays, and everything opens', async ({ page, baseURL }) => {
  const problems = watch(page, baseURL!);
  await page.goto('/');
  // The same shift on every date: the last job, at the fishing boat.
  await page.evaluate(() => {
    const saved = JSON.parse(localStorage.getItem('learnAndPlay:progress')!) as { progress: { shifts: { now: object } } };
    const { shifts } = saved.progress;
    const job = { open: ['fishing', 'rover'], closed: {}, games: [], tasks: 0, well: 0, clicks: 0, level: 1 };
    const now = { ...shifts.now, tasks: 3, over: [{ games: ['vault'], tasks: 3 }, { games: ['bridge'], tasks: 3 }], job };
    localStorage.setItem('learnAndPlay:progress', JSON.stringify({ ...saved, progress: { ...saved.progress, shifts: { ...shifts, now } } }));
  });
  await page.reload();
  await page.getByRole('link', { name: 'Tallfiske' }).click();
  for (const [i, misses] of [0, 1, 2].entries()) {
    await fish(page, misses);
    await expect(page.getByRole('banner').getByRole('img', { name: `${i + 1} av 3 oppgaver er gjort` })).toBeVisible();
    await page.keyboard.press('Enter');
  }
  const message = page.getByRole('dialog', { name: 'Jobben er gjort' });
  await expect(message).toBeVisible();
  await expectGoodLayout(page);
  const before = await purse(page);
  await page.keyboard.press('Enter');
  const said = page.getByText(/^Skiftet er ferdig\. Alt er åpent\. Du får \d+ kr\.$/);
  await expect(said).toBeVisible();
  const gift = Number((await said.innerText()).match(/\d+/)![0]);
  await expect.poll(() => purse(page)).toBe(before + gift);
  await expect(gameLinks(page)).toHaveCount(GAMES.length);
  await expectGoodLayout(page);
  await page.reload();
  await expect(said).toBeVisible();
  expect(await purse(page)).toBe(before + gift);

  await page.getByRole('button', { name: 'Nytt skift' }).click();
  await expect(page.getByRole('img', { name: 'Jobb 1 av 3' })).toBeVisible();
  await expect(gameLinks(page)).toHaveCount(2);
  expect(problems).toEqual([]);
});

test('an adult turns the shifts off, and every game is open', async ({ page }) => {
  await page.goto('/grown-ups/');
  await page.getByRole('radio', { name: 'Uten skift' }).check();
  await expectGoodLayout(page);
  await page.getByRole('link', { name: 'Til basen' }).last().click();
  await expect(gameLinks(page)).toHaveCount(GAMES.length);
  await expect(page.getByRole('button', { name: 'Nytt skift' })).toHaveCount(0);
});
