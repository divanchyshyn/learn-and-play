import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { expectGoodLayout, watch } from './checks';
import { demo, missingLength, openExample } from './demo';
import { turnOffShifts } from './free';

test.beforeEach(({ page }) => turnOffShifts(page));

test('draws the scene, and changes it when a piece is placed', async ({ page }) => {
  const problems = await openExample(page);
  const answer = await missingLength(page);
  const canvas = page.locator('canvas');
  await expect(canvas).toHaveCSS('opacity', '1', { timeout: 60_000 });

  // The scene stands still, so two equal pictures mean that it is ready.
  const settled = async (): Promise<string> => {
    let last = '';
    await expect(async () => {
      const now = (await canvas.screenshot()).toString('base64');
      const same = now === last;
      last = now;
      expect(same).toBe(true);
    }).toPass({ intervals: [500], timeout: 30_000 });
    return last;
  };
  const before = await settled();
  await page.keyboard.type(String(answer + 1));
  await page.keyboard.press('Enter');
  await expect(page.getByText('For langt.')).toBeVisible();
  expect(await settled()).not.toBe(before);

  // Leaving frees the canvas.
  await page.getByRole('link', { name: 'Til basen' }).click();
  await page.getByRole('link', { name: 'For voksne' }).click();
  await expect(canvas).toHaveCount(0);
  expect(problems).toEqual([]);
});

test('opens the workshop from its place in the harbour, and mounts a part', async ({ page }) => {
  test.slow();
  const problems = watch(page, demo);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(demo);
  const canvas = page.locator('canvas');
  await expect(canvas).toHaveCSS('opacity', '1', { timeout: 60_000 });
  // The boat on the slip is a little below the middle of the picture, which gets lower with more games in the list. One press is enough when the harbour is shown.
  const { x, y, width, height } = (await canvas.boundingBox())!;
  await page.mouse.click(x + width * 0.5, y + height * 0.6);
  const motor = page.getByRole('button', { name: /^Motor/ });
  await expect(motor).toBeVisible({ timeout: 60_000 });

  const price = Number((await motor.innerText()).match(/\d+/)![0]);
  await motor.click();
  for (let i = 0; i < price; i += 1) await page.getByRole('button', { name: 'Legg 1 kr' }).click();
  await page.getByRole('button', { name: 'Betal' }).click();
  await expect(page.getByText('Motoren er på plass.')).toBeVisible({ timeout: 60_000 });
  await expect(page.getByRole('img', { name: /Montert: Motor\./ })).toBeVisible();
  expect(problems).toEqual([]);
});

test('puts the flag on the square that is pressed, and only drives when it is told to', async ({ page }) => {
  test.slow();
  const problems = watch(page, demo);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(demo);
  await page.getByRole('link', { name: 'Slanger og stiger' }).click();
  await page.getByRole('button', { name: 'To spillere' }).click();
  for (const plus of await page.getByRole('button', { name: /^Pluss/ }).all()) await plus.click();
  const canvas = page.locator('canvas');
  await expect(canvas).toHaveCSS('opacity', '1', { timeout: 60_000 });
  const { x, y, width, height } = (await canvas.boundingBox())!;
  const flag = page.getByText(/^Flagget står på \d+\.$/);
  const drive = page.getByRole('button', { name: 'Kjør' });
  const put = async (across: number): Promise<number> => {
    const before = (await flag.allInnerTexts())[0] ?? 'none';
    await page.mouse.click(x + width * across, y + height * 0.5);
    await expect(flag).not.toHaveText(before, { timeout: 30_000 });
    return Number((await flag.innerText()).match(/\d+/)![0]);
  };
  await expect(drive).toBeDisabled();
  const first = await put(0.55);
  // A finger covers more than a small square. So a press is never an answer: it can be moved, by one square too.
  const second = await put(0.75);
  expect(second - first).toBe(2);
  await page.getByRole('button', { name: 'Én tilbake' }).click();
  await expect(flag).toHaveText(`Flagget står på ${second - 1}.`);
  await expect(page.getByText('Trykk Kjør.')).toBeVisible();
  await drive.click();
  // Either it was not there, or the vehicle goes there.
  await expect(page.getByText(new RegExp(`^Det var ikke der\\.|= ${second - 1}\\.`)).first()).toBeVisible({ timeout: 30_000 });
  expect(problems).toEqual([]);
});

test('draws the sea for those who ask for reduced motion', async ({ page }) => {
  const problems = watch(page, demo);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(demo);
  await page.getByRole('link', { name: 'Tallfiske' }).click();
  await expect(page.locator('canvas')).toHaveCSS('opacity', '1', { timeout: 60_000 });
  expect(problems).toEqual([]);
});

test('takes no press before the harbour is in the picture', async ({ page }) => {
  // Presses all the time while the scene loads, as an eager finger does.
  await page.addInitScript(() => {
    const seen = { presses: 0 };
    Object.assign(window, { seen });
    setInterval(() => {
      const canvas = document.querySelector('[data-shown="false"] canvas');
      if (!canvas) return;
      const { x, y, width, height } = canvas.getBoundingClientRect();
      for (const [across, down] of [[0.5, 0.86], [0.5, 0.7], [0.5, 0.5]] as const) {
        const at = { clientX: x + width * across, clientY: y + height * down, bubbles: true };
        const target = document.elementFromPoint(at.clientX, at.clientY);
        target?.dispatchEvent(new PointerEvent('pointerdown', at));
        target?.dispatchEvent(new PointerEvent('pointerup', at));
        target?.dispatchEvent(new MouseEvent('click', at));
        seen.presses += 1;
      }
    }, 0);
  });
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(demo);
  await expect(page.locator('canvas')).toHaveCSS('opacity', '1', { timeout: 60_000 });
  expect(await page.evaluate(() => (window as unknown as { seen: { presses: number } }).seen.presses)).toBeGreaterThan(0);
  await expect(page.getByRole('heading', { level: 1, name: 'Basen' })).toBeAttached();
});

/** Counts the canvases that draw, and what is in their buffers and textures. Call it before the page is opened. */
async function countPictures(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const live = new Map<WebGL2RenderingContext, Set<object>>();
    const seen = { most: 0, made: 0, things: () => [...live.values()].reduce((sum, own) => sum + own.size, 0) };
    Object.assign(window, { seen });
    const { prototype } = WebGL2RenderingContext;
    for (const kind of ['Buffer', 'Texture', 'Renderbuffer'] as const) {
      const [make, free] = [prototype[`create${kind}`], prototype[`delete${kind}`]] as [() => object, (thing: object | null) => void];
      Object.assign(prototype, {
        [`create${kind}`](this: WebGL2RenderingContext) {
          const thing = make.call(this);
          live.get(this)?.add(thing);
          return thing;
        },
        [`delete${kind}`](this: WebGL2RenderingContext, thing: object | null) {
          if (thing) live.get(this)?.delete(thing);
          free.call(this, thing);
        },
      });
    }
    const context = HTMLCanvasElement.prototype.getContext as (this: HTMLCanvasElement, ...args: unknown[]) => RenderingContext | null;
    Object.assign(HTMLCanvasElement.prototype, {
      getContext(this: HTMLCanvasElement, ...args: unknown[]) {
        const gl = context.apply(this, args);
        // The app also asks once, with a canvas that is never shown, whether there is WebGL.
        if (gl instanceof WebGL2RenderingContext && this.isConnected && !live.has(gl)) {
          live.set(gl, new Set());
          seen.made += 1;
          seen.most = Math.max(seen.most, live.size);
          this.addEventListener('webglcontextlost', () => live.delete(gl));
        }
        return gl;
      },
    });
  });
}
const pictures = (page: Page) => page.evaluate(() => {
  const { most, made, things } = (window as unknown as { seen: { most: number; made: number; things: () => number } }).seen;
  return { most, made, things: things() };
});

test('has one picture at a time when changing page, and holds no more after three rounds', async ({ page }) => {
  test.slow();
  await countPictures(page);
  const problems = watch(page, demo);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(demo);
  await page.getByRole('button', { name: /finished vehicle/ }).click();
  const canvas = page.locator('canvas');
  const seen = () => pictures(page);
  const held: number[] = [];
  for (let round = 0; round < 3; round += 1) {
    await expect(canvas).toHaveCSS('opacity', '1', { timeout: 60_000 });
    held.push((await seen()).things);
    await page.getByRole('link', { name: 'Verkstedet' }).click();
    await expect(page.getByRole('link', { name: 'Til basen' }).first()).toBeVisible();
    await expect(canvas).toHaveCSS('opacity', '1', { timeout: 60_000 });
    await page.getByRole('link', { name: 'Til basen' }).first().click();
  }
  expect(held[0]).toBeGreaterThan(50);
  expect(held[2]).toBeLessThanOrEqual(held[1]! + 2);
  const { most, made } = await seen();
  expect(made).toBeGreaterThanOrEqual(6);
  expect(most).toBe(1);
  expect(problems).toEqual([]);
});

test('keeps the picture from task to task, and holds no more after some of them', async ({ page }) => {
  test.slow();
  await countPictures(page);
  const problems = watch(page, demo);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const button = (name: string) => page.getByRole('button', { name, exact: true });
  /** One answer after another, whatever they are, until the task is over. */
  const play: Readonly<Record<string, (attempt: number) => Promise<void>>> = {
    Ekkoloddet: async (attempt) => {
      for (let i = 0; i <= attempt; i += 1) await page.keyboard.press('ArrowRight');
      await page.keyboard.press('Enter');
    },
    Signalmasten: async (attempt) => {
      while (await button('Ta ned').isEnabled()) await button('Ta ned').click();
      const flag = page.getByRole('group', { name: 'Flaggkista' }).getByRole('button').nth(attempt);
      while (await flag.isEnabled()) await flag.click();
      await button('Send').click();
    },
  };
  for (const [name, answer] of Object.entries(play)) {
    await page.goto(demo);
    await page.getByRole('link', { name }).click();
    await expect(page.locator('canvas')).toHaveCSS('opacity', '1', { timeout: 60_000 });
    const { made } = await pictures(page);
    const held: number[] = [];
    for (let task = 0; task < 4; task += 1) {
      for (let attempt = 0; attempt < 2 && !(await button('Videre').isVisible()); attempt += 1) await answer(attempt);
      await expect(button('Videre')).toHaveAttribute('aria-disabled', 'false');
      await button('Videre').click();
      await expect(button('Videre')).toBeHidden();
      await expect(page.locator('canvas')).toHaveCSS('opacity', '1', { timeout: 60_000 });
      // What is left of the last task is freed when the next one has been drawn.
      await page.waitForTimeout(500);
      held.push((await pictures(page)).things);
    }
    expect((await pictures(page)).made, name).toBe(made);
    expect(held[3], `${name}: ${held.join(' ')}`).toBeLessThanOrEqual(held[1]!);
  }
  expect(problems).toEqual([]);
});

test('draws the scene again from the start when the browser took the picture away', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(demo);
  const canvas = page.locator('canvas');
  await expect(canvas).toHaveCSS('opacity', '1', { timeout: 60_000 });
  const old = (await canvas.elementHandle())!;
  await old.evaluate((element) => {
    const lose = (element as HTMLCanvasElement).getContext('webgl2')!.getExtension('WEBGL_lose_context')!;
    lose.loseContext();
    setTimeout(() => lose.restoreContext(), 300);
  });
  await expect.poll(() => old.evaluate((element) => element.isConnected), { timeout: 20_000 }).toBe(false);
  await expect(canvas).toHaveCSS('opacity', '1', { timeout: 60_000 });
});

interface Out {
  trip: { current: { time: number; level: { y: number; vy: number; floor: number }; hull: { x: number; z: number; heading: number; vx: number; vz: number; spin: number }; burnt: number } };
}

for (const { locale, says } of [
  { locale: 'nb-NO', says: { go: 'Ut på tur', gauge: /^Diesel: 15 liter/, throttle: 'Gass', full: 'Full fart', empty: /^Tanken er tom\./, tow: 'Slep meg hjem', buy: 'Kjøp', fill: 'Fyll på', less: 'Mindre', lay: 'Legg 1 kr', pay: 'Betal', found: 'Du fant fyret. Nå lyser det.', back: 'Tilbake' } },
  { locale: 'en-GB', says: { go: 'Go for a trip', gauge: /^Diesel: 15 litres/, throttle: 'Throttle', full: 'Full', empty: /^The tank is empty\./, tow: 'Tow me home', buy: 'Buy', fill: 'Fill up', less: 'Less', lay: 'Put down 1 kr', pay: 'Pay', found: 'You found the lighthouse. Now it shines.', back: 'Back' } },
]) {
  test.describe(locale, () => {
    test.use({ locale });

    test('takes the boat out, finds a place, runs out of fuel, is towed home and buys more', async ({ page }) => {
      test.slow();
      const problems = watch(page, demo);
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto(demo);
      await page.getByRole('button', { name: /finished vehicle/ }).click();
      await page.getByRole('link', { name: says.go }).click();
      const gauge = page.getByRole('button', { name: says.gauge });
      await expect(gauge).toBeVisible({ timeout: 60_000 });
      await expectGoodLayout(page);
      const hull = () => page.evaluate(() => (window as unknown as Out).trip.current.hull);
      const berth = await hull();

      const throttle = page.getByRole('slider', { name: says.throttle });
      await page.keyboard.press('ArrowUp');
      await page.keyboard.press('ArrowUp');
      await expect(throttle).toHaveAttribute('aria-valuetext', says.full);
      await expect.poll(async () => Math.hypot((await hull()).x - berth.x, (await hull()).z - berth.z), { timeout: 30_000 }).toBeGreaterThan(3);

      await page.evaluate(() => {
        Object.assign((window as unknown as Out).trip.current.hull, { x: -70, z: -125 });
      });
      await expect(page.getByText(says.found)).toBeVisible({ timeout: 20_000 });
      await expectGoodLayout(page);

      // As if it had gone on for two and a half minutes.
      await page.evaluate(() => {
        (window as unknown as Out).trip.current.burnt = 15_000;
      });
      await expect(page.getByText(says.empty)).toBeVisible({ timeout: 20_000 });
      await expectGoodLayout(page);
      await page.getByRole('button', { name: says.tow }).click();
      await expect.poll(async () => (await hull()).x, { timeout: 20_000 }).toBeCloseTo(berth.x, 0);

      // The pump can be closed again.
      await page.getByRole('button', { name: says.fill, exact: true }).click();
      await page.getByRole('button', { name: says.back, exact: true }).click();
      await expect(page.getByText(says.empty)).toBeVisible();
      await page.getByRole('button', { name: says.fill, exact: true }).click();
      await page.getByRole('button', { name: says.less }).click();
      await page.getByRole('button', { name: says.less }).click();
      const price = Number((await page.getByRole('main').getByRole('status').filter({ hasText: / kr$/ }).innerText()).match(/(\d+) kr$/)![1]);
      await page.getByRole('button', { name: says.buy, exact: true }).click();
      await expectGoodLayout(page);
      for (let i = 0; i < price; i += 1) await page.getByRole('button', { name: says.lay, exact: true }).click();
      await page.getByRole('button', { name: says.pay, exact: true }).click();
      await expect(throttle).toBeVisible();
      await expect(page.getByRole('banner')).toContainText(`${20 - price} kr`);
      expect(problems).toEqual([]);
    });
  });
}

for (const { locale, says } of [
  { locale: 'nb-NO', says: { go: 'Ut på tur', gauge: /^Strøm: 15 kWh/, lift: 'Høyde', found: /^Du fant ørnereiret\./, empty: /^Batteriet er tomt\. Autopiloten flyr hjem\./, home: 'Hjem nå', fill: 'Fyll på' } },
  { locale: 'en-GB', says: { go: 'Go for a trip', gauge: /^Power: 15 kWh/, lift: 'Height', found: /^You found the eagle’s nest\./, empty: /^The battery is empty\. The autopilot flies home\./, home: 'Home now', fill: 'Fill up' } },
]) {
  test.describe(locale, () => {
    test.use({ locale });

    test('flies the drone up, finds the nest, and lets the autopilot fly home', async ({ page }) => {
      test.slow();
      const problems = watch(page, demo);
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto(demo);
      for (let i = 0; i < 2; i += 1) await page.getByRole('button', { name: /finished vehicle/ }).click();
      await page.getByRole('link', { name: says.go }).click();
      await expect(page.getByRole('button', { name: says.gauge })).toBeVisible({ timeout: 60_000 });
      await expectGoodLayout(page);
      const trip = () => page.evaluate(() => (window as unknown as Out).trip.current);
      const berth = (await trip()).hull;

      const lever = page.getByRole('slider', { name: says.lift });
      await page.keyboard.down('e');
      await expect(lever).toHaveAttribute('aria-valuenow', '100');
      await expect.poll(async () => (await trip()).level.y, { timeout: 30_000 }).toBeGreaterThan(4);
      await page.keyboard.up('e');
      await expect(lever).toHaveAttribute('aria-valuenow', '0');

      await page.evaluate(() => {
        const { hull, level } = (window as unknown as Out).trip.current;
        Object.assign(hull, { x: -26, z: -180 });
        level.y = 45;
      });
      await expect(page.getByText(says.found)).toBeVisible({ timeout: 20_000 });
      await page.evaluate(() => {
        (window as unknown as Out).trip.current.burnt = 15_000;
      });
      await expect(page.getByText(says.empty)).toBeVisible({ timeout: 20_000 });
      await expect(page.getByRole('button', { name: says.fill, exact: true })).toBeVisible();
      await expectGoodLayout(page);
      // It is on its way by itself.
      const { z } = (await trip()).hull;
      await expect.poll(async () => (await trip()).hull.z, { timeout: 30_000 }).toBeGreaterThan(z + 3);
      await page.getByRole('button', { name: says.home }).click();
      await expect.poll(async () => (await trip()).hull.x, { timeout: 20_000 }).toBeCloseTo(berth.x, 0);

      await page.getByRole('link', { name: /^(Til basen|To the base)$/ }).first().click();
      await page.getByRole('link', { name: says.go }).click();
      await expect(page.getByText(says.empty)).toBeVisible({ timeout: 60_000 });
      expect(problems).toEqual([]);
    });
  });
}

for (const { locale, says } of [
  { locale: 'nb-NO', says: { go: 'Ut på tur', gauge: /^Bensin: 15 liter/, found: /^Du fant luftballongen\./, empty: /^Tanken er tom\./, home: 'Slep meg hjem' } },
  { locale: 'en-GB', says: { go: 'Go for a trip', gauge: /^Petrol: 15 litres/, found: /^You found the hot-air balloon\./, empty: /^The tank is empty\./, home: 'Tow me home' } },
]) {
  test.describe(locale, () => {
    test.use({ locale });

    test('takes off with the seaplane, finds the balloon, and glides down to the sea', async ({ page }) => {
      test.slow();
      const problems = watch(page, demo);
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto(demo);
      for (let i = 0; i < 4; i += 1) await page.getByRole('button', { name: /finished vehicle/ }).click();
      await page.getByRole('link', { name: says.go }).click();
      await expect(page.getByRole('button', { name: says.gauge })).toBeVisible({ timeout: 60_000 });
      const trip = () => page.evaluate(() => (window as unknown as Out).trip.current);
      const berth = (await trip()).hull;
      // Out where there is room, and already fast.
      const put = (hull: object, y: number) => page.evaluate(([where, height]) => {
        const { current } = (window as unknown as Out).trip;
        Object.assign(current.hull, where);
        current.level.y = height;
      }, [hull, y] as const);
      await page.keyboard.press('ArrowUp');
      await page.keyboard.press('ArrowUp');
      await page.keyboard.down('e');
      await put({ x: -60, z: 0, heading: Math.PI, vx: 0, vz: -16 }, 0);
      await expect.poll(async () => (await trip()).level.y, { timeout: 30_000 }).toBeGreaterThan(5);
      await page.keyboard.up('e');

      await put({ x: -110, z: -80 }, 72);
      await expect(page.getByText(says.found)).toBeVisible({ timeout: 20_000 });
      // Away from the harbour, and empty at once: with something in the way it takes the long way down.
      await page.evaluate(() => {
        const { current } = (window as unknown as Out).trip;
        Object.assign(current.hull, { x: -60, z: -110, heading: 2.6, vx: 0, vz: 0, spin: 0 });
        Object.assign(current.level, { y: 5, vy: 0, needs: 0 });
        current.burnt = 15_000;
      });
      await expect(page.getByText(says.empty)).toBeVisible({ timeout: 20_000 });
      await expect.poll(async () => (await trip()).level.y, { timeout: 45_000 }).toBeLessThan(0.3);
      await expectGoodLayout(page);
      await page.getByRole('button', { name: says.home }).click();
      await expect.poll(async () => (await trip()).hull.x, { timeout: 20_000 }).toBeCloseTo(berth.x, 0);
      expect(problems).toEqual([]);
    });
  });
}

for (const { locale, says } of [
  { locale: 'nb-NO', says: { go: 'Ut på tur', gauge: /^Strøm: 15 kWh/, lift: 'Dybde', found: /^Du fant en kiste full av gull\./, fortress: /^Du fant en gammel festning\./, empty: /^Batteriet er tomt\./, home: 'Slep meg hjem' } },
  { locale: 'en-GB', says: { go: 'Go for a trip', gauge: /^Power: 15 kWh/, lift: 'Depth', found: /^You found a chest full of gold\./, fortress: /^You found an old fortress\./, empty: /^The battery is empty\./, home: 'Tow me home' } },
]) {
  test.describe(locale, () => {
    test.use({ locale });

    test('dives with the submarine, finds the chest, and stays there when the battery is empty', async ({ page }) => {
      test.slow();
      const problems = watch(page, demo);
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto(demo);
      for (let i = 0; i < 3; i += 1) await page.getByRole('button', { name: /finished vehicle/ }).click();
      await page.getByRole('link', { name: says.go }).click();
      await expect(page.getByRole('button', { name: says.gauge })).toBeVisible({ timeout: 60_000 });
      const trip = () => page.evaluate(() => (window as unknown as Out).trip.current);
      const berth = (await trip()).hull;
      const lever = page.getByRole('slider', { name: says.lift });
      await page.keyboard.down('q');
      await expect(lever).toHaveAttribute('aria-valuenow', '-100');
      await expect.poll(async () => (await trip()).level.y, { timeout: 45_000 }).toBeLessThan(-1);
      await page.keyboard.up('q');

      await page.evaluate(() => {
        const { hull, level } = (window as unknown as Out).trip.current;
        Object.assign(hull, { x: -62, z: -98 });
        level.y = -14;
      });
      await expect(page.getByText(says.found)).toBeVisible({ timeout: 20_000 });
      await page.evaluate(() => {
        const { hull, level } = (window as unknown as Out).trip.current;
        Object.assign(hull, { x: -52, z: -2 });
        level.y = -18;
      });
      await expect(page.getByText(says.fortress)).toBeVisible({ timeout: 20_000 });
      await page.evaluate(() => {
        const { current } = (window as unknown as Out).trip;
        current.burnt = 15_000;
        current.level.y = -9;
        current.level.vy = 0;
      });
      await expect(page.getByText(says.empty)).toBeVisible({ timeout: 20_000 });
      const { time } = await trip();
      await expect.poll(async () => (await trip()).time, { timeout: 45_000 }).toBeGreaterThan(time + 3);
      expect((await trip()).level.y).toBeCloseTo(-9, 0);
      await expectGoodLayout(page);
      await page.getByRole('button', { name: says.home }).click();
      await expect.poll(async () => (await trip()).hull.x, { timeout: 20_000 }).toBeCloseTo(berth.x, 0);
      expect(problems).toEqual([]);
    });
  });
}

for (const { locale, says } of [
  { locale: 'nb-NO', says: { go: 'Ut på tur', gauge: /^Rakettdrivstoff: 15 fat/, dry: /^Rakettdrivstoff: 0 fat/, lift: 'Høyde', summit: /^Du fant landingsplassen på fjelltoppen\./, clouds: /^Du er over skyene\./, space: /^Du er i verdensrommet\./, empty: /^Tanken er tom\. Raketten lander med reserven\./, home: 'Hjem nå', meter: 'Høydemåler', meso: /^Du er i mesosfæren\./, inMeso: /6\d km.*Mesosfæren/, exo: /^Du er i eksosfæren\./, inExo: /6\d\d km.*Eksosfæren/ } },
  { locale: 'en-GB', says: { go: 'Go for a trip', gauge: /^Rocket fuel: 15 barrels/, dry: /^Rocket fuel: 0 barrels/, lift: 'Height', summit: /^You found the landing pad on the mountain top\./, clouds: /^You are above the clouds\./, space: /^You are in space\./, empty: /^The tank is empty\. The rocket lands on its reserve\./, home: 'Home now', meter: 'Height gauge', meso: /^You are in the mesosphere\./, inMeso: /6\d km.*Mesosphere/, exo: /^You are in the exosphere\./, inExo: /6\d\d km.*Exosphere/ } },
]) {
  test.describe(locale, () => {
    test.use({ locale });

    test('goes up with the rocket, sees the clouds from above, floats in space, and lands on the mountain by itself', async ({ page }) => {
      test.slow();
      const problems = watch(page, demo);
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.goto(demo);
      for (let i = 0; i < 5; i += 1) await page.getByRole('button', { name: /finished vehicle/ }).click();
      await page.getByRole('link', { name: says.go }).click();
      await expect(page.getByRole('button', { name: says.gauge })).toBeVisible({ timeout: 60_000 });
      const trip = () => page.evaluate(() => (window as unknown as Out).trip.current);
      const berth = (await trip()).hull;
      const put = (hull: object, y: number, burnt: number) => page.evaluate(([where, height, used]) => {
        const { current } = (window as unknown as Out).trip;
        Object.assign(current.hull, where);
        Object.assign(current.level, { y: height, vy: 0 });
        current.burnt = used as number;
      }, [hull, y, burnt] as const);
      const lever = page.getByRole('slider', { name: says.lift });
      await page.keyboard.down('e');
      await expect(lever).toHaveAttribute('aria-valuenow', '100');
      await expect.poll(async () => (await trip()).level.y, { timeout: 45_000 }).toBeGreaterThan(4);
      await page.keyboard.up('e');
      await expect(lever).toHaveAttribute('aria-valuenow', '0');

      const meter = page.getByRole('group', { name: says.meter });
      /** It lies on top of nothing that can be pressed. */
      const expectClear = async () => {
        const own = (await meter.boundingBox())!;
        for (const one of await page.getByRole('main').locator('button, [role="slider"]').all()) {
          const box = (await one.boundingBox())!;
          expect(box.x >= own.x + own.width || own.x >= box.x + box.width || box.y >= own.y + own.height || own.y >= box.y + box.height, await one.getAttribute('aria-label') ?? '').toBe(true);
        }
      };
      await expectClear();

      await put({ x: 40, z: -330 }, 240, 0);
      await expect(page.getByText(says.clouds)).toBeVisible({ timeout: 20_000 });
      await expect(page.getByText(says.clouds)).toBeHidden({ timeout: 20_000 });
      // The gauge tells of a new layer, and how high it is.
      await put({ x: 40, z: -330 }, 9500, 0);
      await expect(page.getByText(says.meso)).toBeVisible({ timeout: 20_000 });
      await expect(meter).toHaveText(says.inMeso);
      // It floats in space, and starts home when the lever is pulled down.
      await put({ x: 40, z: -330 }, 13_950, 0);
      await expect(page.getByText(says.space)).toBeVisible({ timeout: 20_000 });
      await expectGoodLayout(page);
      expect((await trip()).burnt).toBe(0);
      // The first time in space stays on the screen for a while. Then it goes further out.
      await expect(page.getByText(says.space)).toBeHidden({ timeout: 20_000 });
      await put({}, 17_300, 0);
      await expect(page.getByText(says.exo)).toBeVisible({ timeout: 20_000 });
      await expect(meter).toHaveText(says.inExo);
      // With an empty tank too: it can still be steered there.
      await put({}, 14_000, 15_000);
      await expect(page.getByRole('button', { name: says.dry })).toBeVisible({ timeout: 20_000 });
      await expect(lever).toBeVisible();
      await page.keyboard.down('q');
      await expect.poll(async () => (await trip()).level.y, { timeout: 45_000 }).toBeLessThan(13_900);
      await page.keyboard.up('q');
      // Right above the pad with an empty tank: the rest it does by itself.
      await put({ x: 60, z: -445, vx: 0, vz: 0 }, 119, 15_000);
      await expect(page.getByText(says.empty)).toBeVisible({ timeout: 20_000 });
      await expectGoodLayout(page);
      await expectClear();
      await expect.poll(async () => { const { level } = await trip(); return level.y - level.floor; }, { timeout: 60_000 }).toBeLessThan(0.05);
      expect((await trip()).level.y).toBeGreaterThan(100);
      await page.getByRole('button', { name: says.home }).click();
      await expect.poll(async () => (await trip()).hull.z, { timeout: 20_000 }).toBeCloseTo(berth.z, 0);
      expect(problems).toEqual([]);
    });
  });
}

test('finds the lake in the mountains with the drone, and lands on it and takes off with the seaplane', async ({ page }) => {
  test.slow();
  const problems = watch(page, demo);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(demo);
  const trip = () => page.evaluate(() => (window as unknown as Out).trip.current);
  const put = (hull: object, y: number) => page.evaluate(([where, height]) => {
    const { current } = (window as unknown as Out).trip;
    Object.assign(current.hull, { spin: 0 }, where);
    Object.assign(current.level, { y: height, vy: 0 });
  }, [hull, y] as const);
  for (let i = 0; i < 2; i += 1) await page.getByRole('button', { name: /finished vehicle/ }).click();
  await page.getByRole('link', { name: 'Ut på tur' }).click();
  await expect(page.getByRole('button', { name: /^Strøm: 15 kWh/ })).toBeVisible({ timeout: 60_000 });
  await put({ x: 203, z: 356, vx: 0, vz: 0 }, 60);
  await expect(page.getByText(/^Du fant fjellvannet\./)).toBeVisible({ timeout: 20_000 });

  await page.getByRole('link', { name: /^Til basen$/ }).first().click();
  for (let i = 0; i < 2; i += 1) await page.getByRole('button', { name: /finished vehicle/ }).click();
  await page.getByRole('link', { name: 'Ut på tur' }).click();
  await expect(page.getByRole('button', { name: /^Bensin: 15 liter/ })).toBeVisible({ timeout: 60_000 });
  // At the far end of the lake, with its nose towards the dam.
  const heading = Math.atan2(-0.164, -0.986);
  await put({ x: 212, z: 406, heading, vx: 0, vz: 0 }, 48.5);
  await expect.poll(async () => (await trip()).level.y, { timeout: 30_000 }).toBeLessThan(48.1);
  expect((await trip()).level.y).toBeGreaterThan(47.9);
  await put({ x: 212, z: 406, heading, vx: -0.164 * 14, vz: -0.986 * 14 }, 48);
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowUp');
  await page.keyboard.down('e');
  await expect.poll(async () => (await trip()).level.y, { timeout: 40_000 }).toBeGreaterThan(54);
  await page.keyboard.up('e');
  expect(problems).toEqual([]);
});

test('changes to another vehicle where it lies still', async ({ page }) => {
  test.slow();
  const problems = watch(page, demo);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto(demo);
  for (let i = 0; i < 2; i += 1) await page.getByRole('button', { name: /finished vehicle/ }).click();
  await page.getByRole('link', { name: 'Ut på tur' }).click();
  await expect(page.getByRole('button', { name: /^Strøm:/ })).toBeVisible({ timeout: 60_000 });
  // Only what gets to space measures the way there.
  await expect(page.getByRole('group', { name: 'Høydemåler' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Neste fartøy' }).click();
  await expect(page.getByRole('button', { name: /^Diesel:/ })).toBeVisible({ timeout: 60_000 });
  await expect(page.getByRole('slider', { name: 'Høyde' })).toHaveCount(0);
  expect(problems).toEqual([]);
});
