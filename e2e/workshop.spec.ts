import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { SKILL_IDS } from '../src/maths';
import { expectGoodLayout, watch } from './checks';

/** Lays coins and notes for an amount, largest first. */
async function lay(page: Page, amount: number): Promise<void> {
  let left = amount;
  for (const value of [20, 10, 5, 1]) {
    for (; left >= value; left -= value) await page.getByRole('button', { name: `Legg ${value} kr`, exact: true }).click();
  }
}

test('buys the first part without 3D: too little, then right, and it is kept', async ({ page, baseURL }) => {
  const problems = watch(page, baseURL!);
  await page.goto('/');
  await page.getByRole('link', { name: 'Verkstedet' }).click();
  const motor = page.getByRole('button', { name: /^Motor/ });
  const price = Number((await motor.innerText()).match(/\d+/)![0]);
  await expectGoodLayout(page);
  await motor.click();
  await lay(page, price - 1);
  await expectGoodLayout(page);
  await page.getByRole('button', { name: 'Betal' }).click();
  await expect(page.getByText('Det mangler 1 kr.')).toBeVisible();
  await expectGoodLayout(page);
  await lay(page, 1);
  await page.getByRole('button', { name: 'Betal' }).click();
  await expect(page.getByText('Motoren er på plass.')).toBeVisible();
  await expect(page.getByRole('banner')).toContainText(`${20 - price} kr`);

  await page.reload();
  await expect(page.getByText('Montert: Motor.')).toBeVisible();
  await expect(motor).toHaveCount(0);
  expect(problems).toEqual([]);
});

test('shows the price, the counter, the money and the button together, also for the largest bill', async ({ page }) => {
  test.slow();
  await page.goto('/workshop/');
  await expect(page.getByRole('button', { name: /^Motor/ })).toBeVisible();
  await page.evaluate((skills) => {
    const saved = JSON.parse(localStorage.getItem('learnAndPlay:progress')!) as { progress: object };
    // Every number is open, and every note is in the purse.
    const progress = { ...saved.progress, kroner: 2000, switches: Object.fromEntries(skills.map((id) => [id, true])), vehicles: { tugboat: { parts: ['engine'], launched: false } } };
    localStorage.setItem('learnAndPlay:progress', JSON.stringify({ ...saved, progress }));
  }, SKILL_IDS);

  const bill = page.locator('dl');
  const counter = page.getByRole('group', { name: 'Disken' });
  const largest = '2 lines, 9 kinds of money';
  const seen: string[] = [];
  const enough = () => seen.length >= 5 && seen.includes(largest);
  for (let seed = 8; seed <= 12 && !enough(); seed += 1) {
    await page.goto(`/workshop/?seed=${seed}`);
    const parts = page.locator('ul button');
    await expect(parts.first()).toBeVisible();
    for (let i = 0; i < (await parts.count()) && !enough(); i += 1) {
      await parts.nth(i).click();
      const values = await page.getByRole('group', { name: 'Penger' }).getByRole('button').count();
      seen.push(`${await bill.locator('dt').count()} lines, ${values} kinds of money`);
      for (const piece of [100, 50, 20, 10, 5, 1, 1, 1]) {
        const give = page.getByRole('button', { name: `Legg ${piece} kr`, exact: true });
        if ((await give.count()) > 0 && (await give.isEnabled())) await give.click();
      }
      const all = [bill, page.getByRole('main').getByRole('status'), counter, page.getByRole('button', { name: 'Betal' }), ...(await page.getByRole('group', { name: 'Penger' }).getByRole('button').all())];
      for (const part of all) await expect(part).toBeInViewport({ ratio: 1 });
      await expectGoodLayout(page);
      await page.getByRole('button', { name: 'Tilbake', exact: true }).click();
    }
  }
  // The largest there is was among them. Seed 8 has one.
  expect(seen).toContain(largest);
});

test('launches the tugboat with the keyboard alone', async ({ page }) => {
  await page.goto('/workshop/');
  await expect(page.getByRole('button', { name: /^Motor/ })).toBeVisible();
  await page.evaluate(() => {
    const saved = JSON.parse(localStorage.getItem('learnAndPlay:progress')!) as { progress: object };
    const parts = ['engine', 'propeller', 'rudder', 'bollards', 'winch', 'deckhouse', 'funnel', 'wheelhouse', 'fenders', 'mast', 'radar', 'lamps'];
    localStorage.setItem('learnAndPlay:progress', JSON.stringify({ ...saved, progress: { ...saved.progress, vehicles: { tugboat: { parts, launched: false } } } }));
  });
  await page.reload();
  await expect(page.getByRole('button', { name: 'Sjøsett' })).toBeVisible();
  const press = async (name: string) => {
    for (let i = 0; i < 12; i += 1) {
      await page.keyboard.press('Tab');
      if ((await page.evaluate(() => document.activeElement?.textContent)) === name) return page.keyboard.press('Enter');
    }
    throw new Error(`${name} cannot be reached`);
  };
  await press('Sjøsett');
  await expect(page.getByText('Slepebåten flyter.')).toBeVisible();
  await press('Til basen');
  await expect(page.getByRole('heading', { name: 'Basen' })).toBeAttached();
});

test('paints a launched vehicle, and it is kept', async ({ page }) => {
  await page.goto('/workshop/');
  await page.evaluate(() => {
    const saved = JSON.parse(localStorage.getItem('learnAndPlay:progress')!) as { progress: object };
    const progress = { ...saved.progress, kroner: 200, vehicles: { tugboat: { parts: ['engine'], launched: true }, drone: { parts: [], launched: true } } };
    localStorage.setItem('learnAndPlay:progress', JSON.stringify({ ...saved, progress }));
  });
  await page.reload();
  await page.getByRole('button', { name: 'Mal dronen' }).click();
  await page.getByRole('button', { name: 'Forrige' }).click();
  await expect(page.getByText('Slepebåten. Velg en farge.')).toBeVisible();
  await expectGoodLayout(page);
  await page.getByRole('button', { name: /^Grønn .* kr$/ }).click();
  await page.getByRole('button', { name: 'Legg 1 kr', exact: true }).click();
  await page.getByRole('button', { name: 'Betal' }).click();
  const missing = Number((await page.getByRole('main').getByRole('status').innerText()).match(/(\d+) kr(?: for lite tilbake)?\.$/)![1]);
  for (let i = 0; i < missing; i += 1) await page.getByRole('button', { name: 'Legg 1 kr', exact: true }).click();
  await page.getByRole('button', { name: 'Betal' }).click();
  await expect(page.getByRole('button', { name: 'Grønn' })).toHaveAttribute('aria-pressed', 'true');
  await page.reload();
  await page.getByRole('button', { name: 'Mal dronen' }).click();
  await page.getByRole('button', { name: 'Neste' }).click();
  await expect(page.getByRole('button', { name: 'Grønn' })).toHaveAttribute('aria-pressed', 'true');
});

test('keeps every price the player has seen: after a purchase, new paint and a reload', async ({ page }) => {
  await page.goto('/workshop/');
  // A save from before the prices were kept: a drone that is half built, by one who has learned more since.
  await page.evaluate(() => {
    const saved = JSON.parse(localStorage.getItem('learnAndPlay:progress')!) as { progress: { memory: { opened: string[] } } };
    const { memory } = saved.progress;
    const vehicles = { tugboat: { parts: ['engine'], launched: true }, drone: { parts: ['gear', 'winch'], launched: false, pricedFor: memory.opened } };
    const opened = [...memory.opened, 'missing20', 'doubles', 'bonds100', 'plus100', 'minus100', 'table2', 'table5', 'table10'];
    localStorage.setItem('learnAndPlay:progress', JSON.stringify({ ...saved, progress: { ...saved.progress, kroner: 200, vehicles, memory: { ...memory, opened } } }));
  });
  await page.reload();
  const shelf = async (): Promise<string[]> => {
    await expect(page.getByRole('button', { name: /^Kamera .* kr$/ })).toBeVisible();
    return (await page.getByRole('main').getByRole('listitem').allInnerTexts()).map((text) => text.replaceAll(/\s+/g, ' '));
  };
  const pay = async () => {
    await page.getByRole('button', { name: 'Legg 1 kr', exact: true }).click();
    await page.getByRole('button', { name: 'Betal' }).click();
    const missing = Number((await page.getByRole('main').getByRole('status').innerText()).match(/(\d+) kr(?: for lite tilbake)?\.$/)![1]);
    await lay(page, missing);
    await page.getByRole('button', { name: 'Betal' }).click();
  };
  const before = await shelf();
  expect(before.length).toBeGreaterThan(4);

  await page.getByRole('button', { name: /^Batterier .* kr$/ }).click();
  await pay();
  await page.getByRole('button', { name: 'Neste' }).click();
  const others = before.filter((text) => !text.startsWith('Batterier'));
  expect(await shelf()).toEqual(expect.arrayContaining(others));

  await page.getByRole('button', { name: 'Mal slepebåten' }).click();
  await page.getByRole('button', { name: /^Grønn .* kr$/ }).click();
  await pay();
  await expect(page.getByRole('button', { name: 'Grønn' })).toHaveAttribute('aria-pressed', 'true');
  await page.reload();
  expect(await shelf()).toEqual(expect.arrayContaining(others));
  await expectGoodLayout(page);
});
