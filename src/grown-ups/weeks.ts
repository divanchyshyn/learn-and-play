import { INSTALLED } from '../games/installed';
import type { How } from '../maths';
import { dateOf } from '../progress';
import { visit } from '../test/players';
import type { Player } from '../test/players';

/** For the tests of this page: days of shifts by a simulated player, with what really happened. */
export function playWeeks(player: Player, { days, tasks, last, seed }: { days: number; tasks: number; last: Date; seed: string }) {
  let date = '';
  const { progress, next } = visit(player, { seed: `weeks ${seed}`, today: () => date });
  const happened: { date: string; how: How }[] = [];
  for (let day = days - 1; day >= 0; day -= 1) {
    date = dateOf(new Date(last.getFullYear(), last.getMonth(), last.getDate() - day, 12));
    let seconds = 0;
    for (let i = 0; i < tasks; i += 1) {
      const ended = next();
      happened.push({ date, how: ended.how });
      seconds += Math.round(ended.seconds);
    }
    progress.spend(seconds);
  }
  return { progress, happened, installed: INSTALLED };
}
