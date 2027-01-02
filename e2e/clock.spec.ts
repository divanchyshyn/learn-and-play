import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { expectGoodLayout, watch } from './checks';

/** The minutes on the dial that the question asks for: the words or figures of every task a new player gets. */
function asked(question: string): number {
  const moved = question.match(/^Still klokka (en time før|en time etter|to timer etter) (\d+)\.$/);
  if (moved) return ((Number(moved[2]) + { 'en time før': -1, 'en time etter': 1, 'to timer etter': 2 }[moved[1]!]!) % 12) * 60;
  const [, half, hour] = question.match(/^Still klokka på (halv )?(\d+)\.$/)!;
  return half ? ((Number(hour) - 1) % 12) * 60 + 30 : (Number(hour) % 12) * 60;
}

/** Where the hands stand, as a screen reader hears it. */
async function shows(page: Page): Promise<number> {
  const label = await page.getByLabel(/^Fergekaia/).getAttribute('aria-label');
  const [, on, from, long] = label!.match(/Den korte viseren står (?:på (\d+)|mellom (\d+) og \d+)\. Den lange står på (\d+)\./)!;
  return (Number(on ?? from) % 12) * 60 + (Number(long) % 12) * 5;
}

async function turnTo(page: Page, target: number): Promise<void> {
  let left = (target - (await shows(page)) + 720) % 720;
  for (; left >= 60; left -= 60) await page.getByRole('button', { name: '+ 1 time' }).click();
  for (; left >= 30; left -= 30) await page.getByRole('button', { name: '+ 30 min' }).click();
  await page.getByRole('button', { name: 'Klar' }).click();
}

test('plays a whole level without 3D: right, after a mistake, and after two', async ({ page, baseURL }) => {
  const problems = watch(page, baseURL!);
  await page.goto('/games/clock/');
  const next = page.getByRole('button', { name: 'Videre' });
  const status = page.getByRole('main').getByRole('status').first();
  const hourOn = page.getByRole('button', { name: '+ 1 time' });

  for (const misses of [0, 1, 2, 0]) {
    await expect(hourOn).toBeEnabled();
    await expect(next).toBeHidden();
    await expectGoodLayout(page);
    const target = asked((await status.innerText()).trim());
    if (misses > 0) {
      await turnTo(page, (target + 60) % 720);
      await expect(status).toContainText(/For (tidlig|sent)\./);
      await expectGoodLayout(page);
      for (const part of [hourOn, page.getByRole('button', { name: '+ 30 min' }), page.getByRole('button', { name: 'Klar' })]) await expect(part).toBeInViewport({ ratio: 1 });
    }
    await expect(hourOn).toBeEnabled();
    await turnTo(page, misses > 1 ? (target + 120) % 720 : target);
    if (misses > 1) await expect(status).toContainText('Slik gjør du det.');
    else await expect(status).toContainText('Bommen går opp');
    await expect(next).toHaveAttribute('aria-disabled', 'false');
    await next.click();
  }
  await expect(page.getByText('Nivå 2, oppgave 1 av 4')).toBeVisible();
  // 5 kr alone, half of it after a mistake, and nothing when the game did it.
  await expect(page.getByRole('banner')).toContainText('33 kr');
  expect(problems).toEqual([]);
});
