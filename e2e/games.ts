import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import type { Page } from '@playwright/test';

const folder = join(import.meta.dirname, '../src/games');

/** Every game there is, so that a new one is tested in both languages and on small screens without a change here. */
export const GAMES = readdirSync(folder).filter((slug) => existsSync(join(folder, slug, 'game.ts')));

/** What has to be pressed before a game begins, for those that ask something first. */
const FIRST: Readonly<Record<string, RegExp>> = { 'snakes-and-ladders': /^(To spillere|Two players)$/ };

export const asksFirst = (game: string): boolean => game in FIRST;
export async function begin(page: Page, game: string): Promise<void> {
  const first = FIRST[game];
  if (first) await page.getByRole('button', { name: first }).click();
}
