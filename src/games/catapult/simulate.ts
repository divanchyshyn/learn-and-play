import { isRight } from '../../maths';
import { blindly, defineSimulation } from '../../test/simulation';
import { levers, shotsFor } from './rules';

export default defineSimulation({
  endless: true,
  // One number is worked out, wound in and shot.
  tasks: ({ chooseProblems }) => shotsFor((count) => chooseProblems(count)).map((shot) => {
    // A round number is wound in by tens. Otherwise it can be anything on the range.
    const step = levers(shot)?.at(-1) ?? 1;
    const all = Array.from({ length: Math.floor(shot.range / step) + 1 }, (_, i) => i * step);
    return { problems: [shot.problem], seconds: 15, offered: [], blind: blindly(all.filter((n) => isRight(shot.problem, n)).length, all.length) };
  }),
});
