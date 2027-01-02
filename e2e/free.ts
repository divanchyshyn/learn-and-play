import type { Page } from '@playwright/test';

const KEY = 'learnAndPlay:progress';
/** A new player whose adult has turned the shifts off, so that every game is open. */
const SAVE = JSON.stringify({ app: 'learn-and-play', version: 1, progress: { kroner: 20, shifts: { jobs: 0 } } });

/** For the whole browser, at one address. */
export const withoutShifts = (origin: string) => ({ cookies: [], origins: [{ origin, localStorage: [{ name: KEY, value: SAVE }] }] });

/** For one page, wherever it goes. */
export const turnOffShifts = async (page: Page): Promise<void> => {
  await page.addInitScript(([key, save]) => {
    if (!localStorage.getItem(key)) localStorage.setItem(key, save);
  }, [KEY, SAVE] as const);
};
