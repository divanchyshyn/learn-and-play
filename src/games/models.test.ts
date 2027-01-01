import type { BufferGeometry } from 'three';
import { expect, test } from 'vitest';
import * as bridge from './bridge/models';
import * as catapult from './catapult/models';
import * as rover from './rover/models';
import * as snakes from './snakes-and-ladders/models';
import * as vault from './vault/models';

const triangles = (...all: BufferGeometry[]): number => all.reduce((sum, one) => sum + (one.index ?? one.getAttribute('position')).count / 3, 0);

/** What a phone draws of each game, beside the harbour. The sea shows some of it once more, in its mirror. */
test.each([
  ['bridge', 48_000, () => [bridge.lorry(), ...bridge.AXLES.map(() => bridge.axle()), bridge.signaller()]],
  ['catapult', 40_000, () => [catapult.frame(), catapult.arm(), catapult.crew()]],
  ['rover', 25_000, () => [rover.rover(), ...rover.AXLES.map(() => rover.wheels()), rover.station(), rover.charger(true)]],
  ['snakes and ladders', 25_000, () => [snakes.ship(100), snakes.crawler('#f0b41c'), snakes.crawler('#2f7fd0')]],
  ['vault', 75_000, () => [vault.wall(), vault.frame(4, 4), vault.door(), vault.wheel(), ...Array.from({ length: 4 }, () => vault.rims())]],
] as const)('the models of the %s are detailed, and not too heavy', (_, limit, models) => {
  const count = triangles(...(models() as BufferGeometry[]));
  expect(count).toBeLessThan(limit);
  expect(count).toBeGreaterThan(limit / 2);
});

test('the largest tasks are not too heavy either', () => {
  const tiles = Array.from({ length: 20 }, (_, i) => ({ by: i % 2 ? 3 : -3 }));
  expect(triangles(rover.ground({ wide: 5, high: 4, tiles }))).toBeLessThan(30_000);
  const links = Array.from({ length: 10 }, (_, i) => (i % 2 ? { from: 5 + i, to: 55 + i } : { from: 75 + i, to: 15 + i }));
  expect(triangles(snakes.links(100, links))).toBeLessThan(39_000);
  expect(triangles(bridge.span([12, 12, 12, 12]))).toBeLessThan(8_000);
  expect(triangles(bridge.sideBySide(10, 9))).toBeLessThan(2_000);
});
