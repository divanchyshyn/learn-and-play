import { blindly, defineSimulation, sumTakes, TAKES } from '../../test/simulation';
import type { Task } from '../../test/simulation';
import { land, levers, practisedIn, shotsFor, snapOf } from './rules';
import type { Shot } from './rules';

/** The chance of one who sets anything that can be set, at the first and at the second try. */
export function luckOf(shot: Shot): Task['blind'] {
  // A round number is wound in by tens, and a table goes to 10. Otherwise it can be anything on the range.
  const [step, most] = shot.kind === 'line' ? [snapOf(shot), shot.max] : [levers(shot)?.at(-1) ?? 1, shot.kind === 'turns' ? 10 : shot.range];
  const all = Array.from({ length: most / step + 1 }, (_, i) => i * step).filter((n) => n > 0 || shot.kind === 'line');
  return blindly(all.filter((given) => land(shot, given).found === 'hit').length, all.length);
}

/** One number is worked out, wound in and shot, or found on the line by halving it twice in thought. */
const secondsFor = (shot: Shot): number => TAKES.question
  + (shot.kind === 'line' ? 3 * TAKES.look + TAKES.place : sumTakes(shot.problem) + 2 * TAKES.press) + TAKES.press + TAKES.picture;

export default defineSimulation({
  tasks: ({ choosePractice }, level, rng) => shotsFor((count) => choosePractice(count), level, rng)
    .map((shot) => ({ problems: [practisedIn(shot)], seconds: secondsFor(shot), offered: [], blind: luckOf(shot) })),
});
