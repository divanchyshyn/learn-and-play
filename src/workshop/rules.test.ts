import { describe, expect, it } from 'vitest';
import { SKILLS, skillOf } from '../maths';
import type { SkillId } from '../maths';
import { vehicles } from '../vehicles/registry';
import { contents, COUNTER, makeBill, makeOffer, makePaintOffer, MONEY, paintPricedFor, moneyFor, mostFor, offBy, pricedFor, shelfOf } from './rules';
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
    const offer = makeOffer(parts[seed % parts.length]!, skills, `${seed}`, seed % 10 === 0);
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

it('keeps the price of paint while the player saves', () => {
  const built = { parts: [], launched: true };
  const at = (vehicles: Parameters<typeof paintPricedFor>[0]['vehicles']) => paintPricedFor({ switches: {}, vehicles });
  expect(at({ tugboat: built })).toEqual(START);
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
  const bill = makeBill(makeOffer(parts[0]!, START, 'x', true), 20, [], 'x');
  expect(offBy(bill, [bill.target - 4, 1])).toBe(-3);
  expect(offBy(bill, [bill.target, 5])).toBe(5);
  expect(offBy(bill, [bill.target])).toBe(0);
  expect(bill).toMatchObject({ way: 'exact', problems: [] });
});

it('keeps a price while the player saves, and follows an adult at once', () => {
  const tugboat = vehicles.find(({ slug }) => slug === 'tugboat')!;
  const built = { parts: ['engine'], launched: false, pricedFor: START };
  expect(pricedFor({ switches: {} }, built)).toEqual(START);
  expect(pricedFor({ switches: { plus20: false, table2: true } }, built)).toEqual(['bonds20', 'minus20', 'table2']);
  const shelf = shelfOf(tugboat, built, START, true);
  expect(shelf).toEqual(shelfOf(tugboat, built, START, true));
  expect(shelf.map(({ part }) => part.id)).toContain('deckhouse');
  expect(shelf.map(({ part }) => part.id)).not.toContain('funnel');
});
