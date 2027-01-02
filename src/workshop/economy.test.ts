import { describe, expect, it } from 'vitest';
import type { SkillId } from '../maths';
import { build } from '../test/builder';
import type { Builder } from '../test/builder';
import type { Played } from '../test/players';
import { vehicles } from '../vehicles/registry';

const PLAYERS = 12;

const TO_20: SkillId[] = ['bonds20', 'plus20', 'minus20', 'missing20'];
/** Help pays half, so one who needs much of it solves more for the same part. */
const players: [string, Builder, [least: number, most: number]][] = [
  ['new, plays everything', { sure: 8, wants: 'any' }, [50, 140]],
  ['new, takes the dearest part', { sure: 5, wants: 'dearest' }, [50, 190]],
  ['new, plays three games', { sure: 8.5, plays: ['catapult', 'bridge', 'fishing'], wants: 'any' }, [35, 140]],
  ['struggles', { sure: 5.5, helped: 0.5, wants: 'any' }, [50, 190]],
  ['only ever practises to 20', { sure: 3, skills: TO_20, wants: 'dearest' }, [50, 190]],
  ['has practised 300 problems', { sure: 8, wants: 'any', practised: true }, [50, 150]],
];

describe('a player who only earns from solved problems', () => {
  it.each(players)('%s: always reaches the next part, and finishes', (name, player, [least, most]) => {
    const runs = Array.from({ length: PLAYERS }, (_, seed) => build(seed, player));
    const problems = (tasks: readonly Played[]) => tasks.reduce((sum, { task }) => sum + task.problems.length, 0);
    let before = 0;
    // A quarter of an hour a day finishes the first vehicle within four days.
    for (const run of runs) expect(run[0]!.flat().reduce((sum, { seconds }) => sum + seconds, 0) / 60).toBeLessThanOrEqual(60);
    vehicles.forEach(({ slug }, place) => {
      const built = runs.map((run) => run[place]!);
      const totals = built.map((parts) => problems(parts.flat())).sort((a, b) => a - b);
      const minutes = built.map((parts) => parts.flat().reduce((sum, { seconds }) => sum + seconds, 0) / 60).sort((a, b) => a - b);
      const longest = Math.max(...built.flat().map((tasks) => tasks.length));
      console.log(`${name}, ${slug}: ${totals[0]}–${totals.at(-1)} problems, ${totals[PLAYERS / 2]} in the middle and ${minutes[PLAYERS / 2]!.toFixed(0)} minutes, at most ${longest} tasks for one part`);
      // The first vehicle is quick, so that something is finished soon. It is half as much for one who has practised, too.
      expect(totals[PLAYERS / 2]).toBeGreaterThanOrEqual(place === 0 ? least / 2 : least);
      expect(totals[PLAYERS / 2]).toBeLessThanOrEqual(most);
      // There is something to buy at least every second shift.
      expect(longest).toBeLessThanOrEqual(24);
      // Every vehicle is at least about as much work as the one before.
      expect(minutes[PLAYERS / 2]!).toBeGreaterThanOrEqual(before * 0.9);
      before = minutes[PLAYERS / 2]!;
      expect(Math.max(...built.flat().map((tasks) => tasks.reduce((sum, { seconds }) => sum + seconds, 0) / 60))).toBeLessThanOrEqual(player.helped === undefined ? 6 : 12);
    });
    if (!player.practised) expect(runs.every(([tugboat]) => tugboat![0]!.length === 0)).toBe(true);
  }, 20_000);
});
