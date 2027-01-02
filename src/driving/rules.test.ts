import { describe, expect, it } from 'vitest';
import { createRng, openSkills, SKILL_IDS } from '../maths';
import { FIRST_TANK, payFor, TANK } from '../progress/pay';
import { createProgress } from '../progress/store';
import { hostOf, simulated } from '../test/players';
import { contents, COUNTER, makeBill, moneyFor } from '../workshop/rules';
import { burnt, fuelOffers, fuelPricedFor, LITRE, litresIn, thatFit } from './rules';
import { ROOM } from '../test/room';

/** Progress after so many solved problems, one in five with a mistake. */
function playerWith(solved: number, seed: number) {
  const progress = createProgress(null);
  for (let i = 0; i < solved; i += 1) {
    progress.solveTask(progress.chooseProblems(SKILL_IDS, 1, `${seed} ${i}`).map((problem) => ({ problem, how: i % 5 > 0 ? 'alone' : 'helped' })));
  }
  return progress;
}
const skillsOf = (progress: ReturnType<typeof createProgress>) => {
  return openSkills(progress.store.getState().memory, progress.course());
};

describe('fuel', () => {
  it('is used by the throttle, and never by the clock', () => {
    expect(burnt(0, 3600)).toBe(0);
    expect(burnt(1, 10)).toBe(LITRE);
    expect(burnt(-1, 10)).toBe(LITRE);
    // Half the speed for twice as long is as far, for half the fuel.
    expect(burnt(0.5, 20)).toBe(LITRE / 2);
    expect(FIRST_TANK / burnt(1, 60)).toBe(2.5);
    expect(TANK / burnt(1, 60)).toBe(5);
  });

  it('never looks empty with a little left', () => {
    expect([0, 1, 1000, 1001].map(litresIn)).toEqual([0, 1, 1, 2]);
  });

  it('is sold in amounts there is room for', () => {
    const offers = fuelOffers(['plus20', 'bonds20']);
    expect(thatFit(offers, TANK - 3 * LITRE).map(({ litres }) => litres)).toEqual([2, 3]);
    expect(thatFit(offers, TANK - LITRE)).toEqual([]);
  });
});

const levels = [0, 60, 90, 150, 300];
describe.each(levels)('for a player who has solved %i problems', (solved) => {
  const players = Array.from({ length: 2 }, (_, seed) => playerWith(solved, seed));

  it('gives about a minute at full speed or more for a minute of play', () => {
    for (const progress of players) {
      const minute = simulated.map((game) => {
        const rng = createRng(game.slug);
        const level = Math.min(6, 1 + Math.floor(solved / 40));
        const tasks = Array.from({ length: 40 }, () => game.tasks(hostOf(progress, game, rng), level, rng)).flat();
        return (tasks.reduce((sum, { problems }) => sum + payFor(problems.map((problem) => ({ problem, how: 'alone' })), game.paid), 0) / tasks.reduce((sum, { seconds }) => sum + seconds, 0)) * 60;
      });
      const earned = minute.reduce((sum, pay) => sum + pay, 0) / minute.length;
      const { litres, offer } = fuelOffers(skillsOf(progress)).at(-1)!;
      const bought = (earned / (offer.price / litres)) * LITRE / burnt(1, 60);
      expect(bought, `${earned.toFixed(1)} kr a minute, ${litres} for ${offer.price} kr`).toBeGreaterThan(0.9 / ROOM);
      expect(bought, `${earned.toFixed(1)} kr a minute, ${litres} for ${offer.price} kr`).toBeLessThan(1.6 * ROOM);
    }
  });

  it('sells up to a full tank, with plus and minus the player knows', () => {
    for (const progress of players) {
      const skills = skillsOf(progress);
      const offers = fuelOffers(skills);
      expect(offers.map(({ litres }) => litres)).toEqual(Array.from({ length: 29 }, (_, i) => i + 2));
      expect(thatFit(offers, 0).at(-1)!.litres * LITRE).toBe(TANK);
      // The smallest is less than a round or two of any game.
      expect(offers[0]!.offer.price).toBeLessThanOrEqual(20);
      for (let seed = 0; seed < 1000; seed += 1) {
        const { offer } = offers[seed % offers.length]!;
        const purse = offer.price + (seed % 90);
        const bill = makeBill(offer, purse, skills, `${seed}`);
        expect(bill.problems.every(({ operation }) => operation === 'plus' || operation === 'minus')).toBe(true);
        expect(contents(bill).skills.every((id) => skills.includes(id))).toBe(true);
        // However much it is, there is room on the counter for it.
        let left = bill.target;
        let pieces = 0;
        for (const value of moneyFor(bill, purse, skills).reverse()) {
          pieces += Math.floor(left / value);
          left %= value;
        }
        expect(left).toBe(0);
        expect(pieces).toBeLessThanOrEqual(COUNTER);
      }
    }
  });
});

it('becomes only a little dearer as the player learns more', () => {
  const full = (skills: Parameters<typeof fuelOffers>[0]) => fuelOffers(skills).at(-1)!.offer.price;
  const first = full(skillsOf(createProgress(null)));
  // 3 kr a litre.
  expect(first).toBe(90);
  expect(full(SKILL_IDS)).toBeGreaterThan(first);
  expect(full(SKILL_IDS)).toBeLessThanOrEqual(first * 1.6);
});

it('keeps its price until fuel is bought', () => {
  const progress = playerWith(0, 1);
  progress.launchVehicle('tugboat');
  const price = () => {
    const state = progress.store.getState();
    return fuelOffers(fuelPricedFor(state, state.vehicles.tugboat));
  };
  const before = price();
  for (let i = 0; i < 300; i += 1) progress.solveTask(progress.chooseProblems(SKILL_IDS, 1, i).map((problem) => ({ problem, how: 'alone' })));
  expect(price()).toEqual(before);
  expect(progress.buyFuel({ vehicle: 'tugboat', ml: 2000, price: before[0]!.offer.price })).toBe(true);
  expect(price()).not.toEqual(before);
});
