import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { watch } from './checks';

/** The one-file demo on disk. */
export const demo = pathToFileURL(resolve(import.meta.dirname, '../dist-demo/index.html')).href;

/** Opens the one-file demo from disk, where any request at all would fail, and starts the example game. */
export async function openExample(page: Page): Promise<string[]> {
  const problems = watch(page, demo);
  await page.goto(demo);
  await page.getByRole('link', { name: 'Røret' }).click();
  return problems;
}

/** Reads the task, and gives the length that is missing. */
export async function missingLength(page: Page): Promise<number> {
  const line = page.getByText(/m i alt/);
  await expect(line).toBeVisible();
  const [gap, laid] = (await line.innerText()).match(/\d+/g)!.map(Number);
  return gap! - laid!;
}
