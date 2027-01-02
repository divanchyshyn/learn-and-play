import { blindly, defineSimulation } from '../../test/simulation';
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

export default defineSimulation({
  // One number is worked out, wound in and shot, or found on the line.
  tasks: ({ choosePractice }, level, rng) => shotsFor((count) => choosePractice(count), level, rng)
    .map((shot) => ({ problems: [practisedIn(shot)], seconds: shot.kind === 'line' ? 11 : 15, offered: [], blind: luckOf(shot) })),
});
