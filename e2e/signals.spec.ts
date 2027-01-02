import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { expectGoodLayout, watch } from './checks';

/** What the screen reader hears at the mast: the flags by name, and `tomt` where nothing flies. */
async function flags(page: Page): Promise<string[]> {
  const label = await page.getByRole('group', { name: /^En signalmast/ }).getAttribute('aria-label');
  return label!.replace(/^.*Flaggene: /, '').replace(/\.$/, '').split(', ');
}

/** The flags of a new player go round and round: the shortest round that fits what flies. */
function goOn(line: string[]): string[] {
  const known = line.indexOf('tomt');
  let round = 1;
  while (line.slice(round, known).some((sign, i) => sign !== line[i])) round += 1;
  return line.slice(known).map((_, i) => line[(known + i) % round]!);
}

test('misses once and gets the round, then hoists the flags that go on', async ({ page, baseURL }) => {
  const problems = watch(page, baseURL!);
  await page.goto('/');
  await page.getByRole('link', { name: 'Signalmasten' }).click();
  await expect(page.getByText('Heis de neste flaggene.')).toBeVisible();
  await expectGoodLayout(page);
  const right = goOn(await flags(page));

  const locker = page.getByRole('group', { name: 'Flaggkista' }).getByRole('button');
  const names = (await locker.evaluateAll((buttons) => buttons.map((button) => button.getAttribute('aria-label')!.replace('Heis ', ''))));
  const hoist = (name: string) => page.getByRole('button', { name: `Heis ${name}`, exact: true }).click();
  await hoist(names.find((name) => name !== right[0])!);
  for (const name of right.slice(1)) await hoist(name);
  await page.getByRole('button', { name: 'Send' }).click();
  await expect(page.getByText('Det passer ikke ennå.')).toBeVisible();
  await expect(page.getByRole('img', { name: /^Dette går igjen/ })).toBeVisible();
  await expectGoodLayout(page);

  await hoist(right[0]!);
  await page.getByRole('button', { name: 'Send' }).click();
  await expect(page.getByText('Signalet er riktig!')).toBeVisible();
  await expect(page.getByRole('banner')).not.toContainText(/\b20 kr/);
  await expectGoodLayout(page);
  await page.getByRole('button', { name: 'Videre' }).click();
  await expect(page.getByText('signal 2 av 4')).toBeVisible();
  expect(problems).toEqual([]);
});
