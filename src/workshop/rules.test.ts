import { describe, expect, it } from 'vitest';
import { INSTALLED } from '../games/installed';
import { SKILLS, skillOf } from '../maths';
import type { SkillId } from '../maths';
import { vehicles } from '../vehicles/registry';
import { contents, COUNTER, dearestSeen, LEAST, makeBill, makeOffer, makePaintOffer, MONEY, MOST_DEARER, paintOffer, paintPricedFor, moneyFor, mostFor, offBy, pricedFor, shelfOf } from './rules';
import type { Bill } from './rules';

const SEEDS = 1000;
const START: SkillId[] = ['bonds20', 'plus20', 'minus20'];
const until = (last: SkillId): SkillId[] => SKILLS.slice(0, SKILLS.findIndex(({ id }) => id === last) + 1).map(({ id }) => id);
const stages: [string, SkillId[]][] = [
  ['the start', START],
  ['numbers to 20', [...START, 'missing20', 'doubles']],
  ['numbers to 100', until('money100')],
  ['the first tables', until('table5')],
  ['every table', until('table7')],
  ['everything', SKILLS.map(({ id }) => id)],
  ['nothing', []],
];
const parts = vehicles.flatMap((vehicle) => vehicle.parts);

/** The fewest pieces that make an amount. */
const pieces = (amount: number): number => [...MONEY].reverse().reduce((count, value) => {
  const used = Math.floor(amount / value);
  amount -= used * value;
  return count + used;
}, 0);

describe.each(stages)('with %s open', (_, skills) => {
  const most = mostFor(skills);
  const bills = Array.from({ length: SEEDS }, (_, seed): { bill: Bill; purse: number } => {
    const offer = makeOffer(parts[seed % parts.length]!, skills, `${seed}`, { place: seed % 5, first: seed % 10 === 0 });
    const purse = offer.price + (seed % 4) * Math.round(most / 5);
    return { purse, bill: makeBill(offer, purse, skills, `${seed}`) };
  });

  it('never shows a number or a sum that is not open', () => {
    for (const { bill } of bills) {
      const { numbers, skills: used } = contents(bill);
      expect(Math.max(...numbers)).toBeLessThanOrEqual(most);
      expect(numbers.every((n) => Number.isInteger(n) && n >= 0)).toBe(true);
      expect(used.every((id) => skills.includes(id) && skillOf(id).max <= most)).toBe(true);
    }
  });

  it('asks for what is really owed, and it can be laid with the money there is', () => {
    for (const { bill, purse } of bills) {
      const { made, price, way, given, target } = bill;
      if (made.kind === 'sum') expect(made.part + made.fitting).toBe(price);
      if (made.kind === 'several') expect(made.count * made.each).toBe(price);
      expect(target).toBe({ exact: price, rest: price - given, change: given - price }[way]);
      expect(target).toBeGreaterThan(0);
      if (way === 'change') expect(given).toBeLessThanOrEqual(purse);
      expect(pieces(target)).toBeLessThanOrEqual(COUNTER);
      expect(moneyFor(bill, purse, skills)).toContain(1);
    }
  });
});

it.each(stages)('sells paint with the larger numbers of %s', (_, skills) => {
  const paint = { id: 'red', pieces: { name: { nb: 'spann', en: 'tins' }, counts: [4, 5, 6, 7, 8, 9, 10] } };
  const prices = { paint: 0, part: 0 };
  for (let seed = 0; seed < SEEDS; seed += 1) {
    const offer = makePaintOffer(paint, skills, String(seed));
    const purse = offer.price + (seed % 900);
    const bill = makeBill(offer, purse, skills, String(seed));
    const { numbers, skills: used } = contents(bill);
    expect(Math.max(...numbers)).toBeLessThanOrEqual(mostFor(skills));
    for (const id of used) expect(skills).toContain(id);
    expect(pieces(bill.target)).toBeLessThanOrEqual(COUNTER);
    prices.paint += offer.price;
    prices.part += makeOffer(parts[seed % parts.length]!, skills, String(seed)).price;
  }
  expect(prices.paint).toBeGreaterThan(prices.part);
});

it('prices new paint for the latest purchase', () => {
  const built = { parts: [], launched: true };
  const at = (vehicles: Parameters<typeof paintPricedFor>[0]['vehicles']) => paintPricedFor({ switches: {}, vehicles });
  // With nothing bought it is what a new player starts with in the games that are here.
  expect(at({ tugboat: built })).toEqual(SKILLS.filter(({ id, after }) => after.length === 0 && INSTALLED.has(id)).map(({ id }) => id));
  // The latest purchase of all decides, whichever vehicle it was for.
  expect(at({ tugboat: { ...built, pricedFor: START }, drone: { ...built, pricedFor: [...START, 'plus100'] } })).toEqual([...START, 'plus100']);
});

it('has every kind of bill once there is room for it', () => {
  const kinds = (skills: SkillId[]) => new Set(Array.from({ length: SEEDS }, (_, seed) => {
    const bill = makeBill(makeOffer(parts[seed % parts.length]!, skills, `${seed}`), 1000, skills, `${seed}`);
    return `${bill.made.kind} ${bill.way}`;
  }));
  expect(kinds(START)).toEqual(new Set(['sum exact', 'whole change', 'whole rest']));
  const all = kinds(SKILLS.map(({ id }) => id));
  for (const kind of ['whole', 'sum', 'several']) for (const way of ['rest', 'change']) expect(all).toContain(`${kind} ${way}`);
});

it('says how much is missing, or too much', () => {
  const bill = makeBill(makeOffer(parts[0]!, START, 'x', { first: true }), 20, [], 'x');
  expect(offBy(bill, [bill.target - 4, 1])).toBe(-3);
  expect(offBy(bill, [bill.target, 5])).toBe(5);
  expect(offBy(bill, [bill.target])).toBe(0);
  expect(bill).toMatchObject({ way: 'exact', problems: [] });
});

it('makes new prices from the last purchase, and follows an adult at once', () => {
  const tugboat = vehicles.find(({ slug }) => slug === 'tugboat')!;
  const built = { parts: ['engine'], launched: false, pricedFor: START };
  expect(pricedFor({ switches: {} }, built)).toEqual(START);
  expect(pricedFor({ switches: { plus20: false, table2: true } }, built)).toEqual(['bonds20', 'minus20', 'table2']);
  const shelf = shelfOf(tugboat, built, START, 0, null);
  expect(shelf).toEqual(shelfOf(tugboat, built, START, 0, null));
  expect(shelf.map(({ part }) => part.id)).toContain('deckhouse');
  expect(shelf.map(({ part }) => part.id)).not.toContain('funnel');
});

describe('a price the player has seen', () => {
  const ALL = SKILLS.map(({ id }) => id);
  const drone = vehicles.find(({ slug }) => slug === 'drone')!;
  const seen = Object.fromEntries(shelfOf(drone, undefined, START, 1, null).map(({ part, offer: { price, made } }) => [part.id, { price, made }]));
  const priceOf = (shelf: ReturnType<typeof shelfOf>, id: string) => shelf.find(({ part }) => part.id === id)!.offer;

  it('stays after another purchase, and when larger numbers open', () => {
    const built = { parts: ['gear'], launched: false, pricedFor: ALL, offers: seen };
    const shelf = shelfOf(drone, built, ALL, 1, 20);
    expect(priceOf(shelf, 'battery')).toEqual({ part: 'battery', ...seen.battery });
    // The arms are new on the shelf.
    expect(priceOf(shelf, 'arms').price).toBeGreaterThan(20);
  });

  it('is made again when an adult turns off something in it', () => {
    const offers = { battery: { price: 42, made: { kind: 'several', count: 6, each: 7 } } } as const;
    const at = (skills: SkillId[]) => priceOf(shelfOf(drone, { parts: [], launched: false, offers }, skills, 1, 42), 'battery');
    expect(at(ALL).price).toBe(42);
    expect(at(ALL.filter((id) => id !== 'table6' && id !== 'table7')).made).not.toEqual(offers.battery.made);
    expect(at(START).price).toBeLessThanOrEqual(20);
  });

  it('stays for paint too', () => {
    const red = { id: 'red', pieces: { name: { nb: 'spann', en: 'tins' }, counts: [4, 5] } };
    const tugboat = { parts: [], launched: true, pricedFor: START };
    const { part, ...price } = paintOffer(red, 'tugboat', { switches: {}, vehicles: { tugboat } });
    const vehiclesNow = { tugboat: { ...tugboat, offers: { [part]: price } }, drone: { parts: [], launched: false, pricedFor: ALL } };
    expect(paintOffer(red, 'tugboat', { switches: {}, vehicles: vehiclesNow })).toEqual({ part, ...price });
    expect(paintOffer(red, 'drone', { switches: {}, vehicles: vehiclesNow }).price).toBeGreaterThan(price.price);
  });

  it('is never far below a new one', () => {
    const offers = { a: { price: 12, made: { kind: 'whole' } }, b: { price: 30, made: { kind: 'whole' } } } as const;
    expect(dearestSeen({ vehicles: {} })).toBeNull();
    expect(dearestSeen({ vehicles: { tugboat: { parts: [], launched: false }, drone: { parts: [], launched: false, offers } } })).toBe(30);
    for (let seed = 0; seed < SEEDS; seed += 1) {
      const dearest = 8 + (seed % 60);
      const part = parts[seed % parts.length]!;
      const most = Math.max(LEAST, dearest * MOST_DEARER);
      expect(makeOffer(part, ALL, `${seed}`, { place: 4, dearest }).price).toBeLessThanOrEqual(most);
      expect(makePaintOffer(part, ALL, `${seed}`, dearest).price).toBeLessThanOrEqual(most);
    }
  });
});
