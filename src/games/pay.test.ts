import { expect, it } from 'vitest';
import { createRng, SKILL_IDS } from '../maths';
import { payFor } from '../progress/pay';
import { createProgress } from '../progress/store';
import { TASKS } from '../test/tasks';
import { games } from './registry';

const LEVELS = 120;
/** The best paid game gives no more than this many times the worst paid. */
const MOST_UNEVEN = 2;

/** Progress after so many problems of all kinds. */
function playerAfter(solved: number) {
  const progress = createProgress(null);
  for (let i = 0; i < solved; i += 1) {
    progress.solveTask(progress.chooseProblems(SKILL_IDS, 1, i).map((problem) => ({ problem, firstTry: i % 5 > 0 })));
  }
  return progress;
}

it.each([
  { name: 'new', solved: 0, levels: [1, 3] },
  { name: 'learning', solved: 60, levels: [2, 5] },
  { name: 'practised', solved: 300, levels: [6, 12] },
] as const)('pays about the same a minute in every game, for a $name player', ({ name, solved, levels }) => {
  const progress = playerAfter(solved);
  const perMinute = games.map(({ slug, skills, paid }) => {
    const play = TASKS[slug];
    if (!play) throw new Error(`Add ${slug} to src/test/tasks.ts, so that its pay is compared with the others`);
    const rng = createRng(`${name} ${slug}`);
    const tasks = Array.from({ length: LEVELS }, () =>
      play((count, only = skills) => progress.chooseProblems(only, count, rng.next()), rng.int(levels[0], levels[1]), rng)).flat();
    const kroner = tasks.reduce((sum, { problems }) => sum + payFor(problems, paid), 0);
    return [slug, kroner / (tasks.reduce((sum, { seconds }) => sum + seconds, 0) / 60)] as const;
  });
  console.log(`${name}: ${perMinute.map(([slug, kroner]) => `${slug} ${kroner.toFixed(1)}`).join(', ')} kr a minute`);
  const all = perMinute.map(([, kroner]) => kroner);
  expect(Math.max(...all) / Math.min(...all)).toBeLessThanOrEqual(MOST_UNEVEN);
});
