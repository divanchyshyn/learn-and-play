import { INSTALLED } from '../games/installed';
import { createRng } from '../maths';
import type { How } from '../maths';
import { dateOf } from '../progress';
import { createProgress } from '../progress/store';
import { attempt, hostOf, simulated } from '../test/players';
import type { Player } from '../test/players';
import type { Task } from '../test/simulation';

/** For the tests of this page: days of mixed play by a simulated player, with what really happened. */
export function playWeeks(player: Player, { days, tasks, last, seed }: { days: number; tasks: number; last: Date; seed: string }) {
  const rng = createRng(`weeks ${seed}`);
  let date = '';
  const progress = createProgress(null, { today: () => date });
  const happened: { date: string; how: How }[] = [];
  const begun = new Map<string, { left: Task[]; level: number }>();
  for (let day = days - 1; day >= 0; day -= 1) {
    date = dateOf(new Date(last.getFullYear(), last.getMonth(), last.getDate() - day, 12));
    let seconds = 0;
    let game = rng.pick(simulated);
    for (let i = 0; i < tasks; i += 1) {
      if (i % 4 === 0) game = rng.pick(simulated);
      let now = begun.get(game.slug);
      if (!now) begun.set(game.slug, now = { left: [], level: 0 });
      if (now.left.length === 0) {
        now.level = Math.min(game.levels, now.level + 1);
        now.left = game.tasks(hostOf(progress, game, rng), now.level, rng);
      }
      const task = now.left.shift()!;
      const ended = attempt(player, task, rng, game.endless);
      progress.solveTask(task.problems.map((problem) => ({ problem, how: ended.how })), game.paid);
      happened.push({ date, how: ended.how });
      seconds += Math.round(ended.seconds);
    }
    progress.spend(seconds);
  }
  return { progress, happened, installed: INSTALLED };
}
