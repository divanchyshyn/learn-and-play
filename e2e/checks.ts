import { expect } from '@playwright/test';
import type { Page } from '@playwright/test';

/** Collects what must never happen: errors, and requests to another site. */
export function watch(page: Page, own: string) {
  const problems: string[] = [];
  page.on('pageerror', (error) => problems.push(error.message));
  page.on('console', (message) => message.type() === 'error' && problems.push(message.text()));
  page.on('request', (request) => {
    const url = request.url();
    if (!url.startsWith(own) && !url.startsWith('data:') && !url.startsWith('blob:')) problems.push(`request to ${url}`);
  });
  return problems;
}

/** Nothing sticks out at the side, and everything that can be pressed is large enough. */
export async function expectGoodLayout(page: Page): Promise<void> {
  const layout = await page.evaluate(() => ({
    overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    small: [...document.querySelectorAll('button, a, [role="slider"]')]
      .map((element) => ({ name: element.getAttribute('aria-label') ?? element.textContent, box: element.getBoundingClientRect() }))
      .filter(({ box }) => box.width < 47.5 || box.height < 47.5)
      .map(({ name }) => name),
  }));
  expect(layout).toEqual({ overflow: 0, small: [] });
}
