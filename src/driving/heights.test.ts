import { expect, it } from 'vitest';
import { TANK } from '../progress/pay';
import { atBerth } from '../test/trips';
import { drive } from '../vehicles/rocket/fly';
import { DECK } from '../vehicles/rocket/parts';
import rocket from '../vehicles/rocket/vehicle';
import { alongLadder, kmAt, layerAt, LAYERS, MARKS, shownHeight, yAt } from './heights';
import { advance, newTrip } from './trip';
import { CLOUDS_AT, ORBIT, SPACE, SUMMIT } from './world';

const km = (y: number): number => kmAt(y, SPACE, DECK);

it('is 0 on the pad and 100 km where space begins, and always rises', () => {
  expect(rocket.drives!.rests).toBe(DECK);
  expect(km(DECK)).toBe(0);
  expect(km(0)).toBe(0);
  expect(km(SPACE)).toBe(100);
  expect(km(SPACE + ORBIT)).toBe(400);
  expect(shownHeight(km(SPACE - 0.01), 'nb')).toBe('99 km');
  for (let y = DECK; y < SPACE + ORBIT + 4740; y += 7) {
    expect(km(y + 7)).toBeGreaterThan(km(y));
    expect(alongLadder(km(y + 7))).toBeGreaterThan(alongLadder(km(y)));
  }
  expect(alongLadder(km(SPACE + ORBIT + 4750))).toBe(1);
});

it.each([0, 20, 80, 100, 160, 300, 399, 400, 540, 900, 2000])('finds the place of %d km, and back', (at) => {
  expect(kmAt(yAt(at), SPACE, 0)).toBeCloseTo(at, 6);
});

it('puts the landing pad on the mountain and the clouds where they could be', () => {
  expect(km(SUMMIT.top)).toBeGreaterThan(MARKS[0].at);
  expect(km(SUMMIT.top)).toBeLessThan(1);
  expect(km(CLOUDS_AT)).toBeCloseTo(1.2, 1);
});

it('knows the layer on both sides of every border', () => {
  LAYERS.forEach(({ id, from }, i) => {
    expect(layerAt(from)).toBe(id);
    if (i > 0) expect(layerAt(from - 0.01)).toBe(LAYERS[i - 1]!.id);
  });
});

it('leaves room between the marks on the ladder', () => {
  const places = MARKS.map(({ at }) => alongLadder(at));
  places.slice(1).forEach((place, i) => expect(place - places[i]!).toBeGreaterThan(0.07));
});

it.each([
  [0, '0 m', '0 m'], [0.07, '70 m', '70 m'], [0.996, '990 m', '990 m'], [1, '1,0 km', '1.0 km'], [4.28, '4,2 km', '4.2 km'],
  [9.99, '9,9 km', '9.9 km'], [37.8, '37 km', '37 km'], [1234, '1 230 km', '1,230 km'],
])('writes %d km', (height, nb, en) => {
  expect(shownHeight(height, 'nb').replace(/\s/g, ' ')).toBe(nb);
  expect(shownHeight(height, 'en')).toBe(en);
});

it('passes every layer on a full tank', () => {
  const trip = newTrip(atBerth(4), DECK);
  const seen: string[] = [];
  for (let i = 0; i < 400 && trip.burnt < TANK; i += 1) {
    advance(trip, drive, { turn: 0, throttle: 0, lift: 1 }, [], 0.5, TANK);
    const layer = layerAt(km(trip.level.y));
    if (seen.at(-1) !== layer) seen.push(layer);
  }
  expect(seen).toEqual(LAYERS.map(({ id }) => id));
});
