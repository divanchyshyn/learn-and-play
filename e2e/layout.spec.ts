import { expect, test } from '@playwright/test';
import { begin, GAMES } from './games';

for (const locale of ['nb-NO', 'en-GB']) {
  test.describe(locale, () => {
    test.use({ locale });

    for (const [name, width, height] of [['a phone on its side', 812, 375], ['a small phone', 375, 667]] as const) {
      test(`shows the whole question and every control on ${name}`, async ({ page }, { project }) => {
        test.skip(project.name !== 'phone', 'sets its own size');
        await page.setViewportSize({ width, height });
        for (const game of GAMES) {
          await page.goto(`/games/${game}/`);
          await begin(page, game);
          const buttons = page.getByRole('main').getByRole('button');
          await expect(buttons.first()).toBeVisible();
          // Without 3D the board game has a number pad as well, which may be scrolled to.
          if (game !== 'snakes-and-ladders') for (const button of await buttons.all()) await expect(button, game).toBeInViewport({ ratio: 1 });
          await expect(page.getByRole('main').getByRole('status').first(), game).toBeInViewport({ ratio: 1 });
        }
      });
    }
  });
}
