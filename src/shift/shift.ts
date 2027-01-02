import { SPOTS, EXPOSED } from '../base/spots';
import type { Game } from '../games/registry';
import { openSkills, resting, skillOf } from '../maths';
import type { Solved } from '../maths';
import { dateOf, progress } from '../progress';
import { rewardFor } from './reward';
import { countTask, endJob, isDue, isOpen, masteredIn, refresh, startShift } from './rules';
import type { Workplace } from './rules';

/** Between the rules of a shift and the saved progress. */

type Sort = Pick<Game, 'slug' | 'skills' | 'alike' | 'outside'>;

/** The games that are part of shifts, with what the rules need to know about each. */
export function workplaces(games: readonly Sort[]): Workplace[] {
  const { memory } = progress.store.getState();
  const course = progress.course();
  const rests = resting(memory, course);
  const open = new Set(openSkills(memory, course).filter((id) => !rests.has(id)));
  return games.filter(({ outside }) => !outside).map(({ slug, skills, alike }) => ({
    slug, strand: skillOf(skills[0]).strand, ...(alike !== undefined && { alike }),
    ready: skills.some((id) => open.has(id)),
    closedBy: (Object.hasOwn(SPOTS, slug) ? SPOTS[slug]!.closedBy : undefined) ?? EXPOSED,
  }));
}

const today = (): string => dateOf(new Date());

/** When the app opens: there is a shift, and it is today's or one that has begun. */
export const openHarbour = (games: readonly Sort[]): void => progress.changeShifts((shifts) => refresh(shifts, workplaces(games), today()));

/**
 * When the base is shown: a job that is over makes room for the next, and a finished shift is paid. `vehicles` are those that
 * can be taken out, the newest first. Doing it twice changes nothing more.
 */
export function comeHome(games: readonly Game[], vehicles: readonly string[]): void {
  const places = workplaces(games);
  const before = progress.store.getState().shifts;
  const mastered = before.jobs > 0 && before.now ? masteredIn(before.now) : null;
  const game = games.find(({ slug }) => slug === mastered);
  // A job is shorter than a level, so a level would never grow otherwise. The game may have opened the next one itself.
  if (game && progress.levelOf(game.slug) === before.now!.job!.level) progress.reachLevel(game.slug, Math.min(game.levels, before.now!.job!.level + 1));
  progress.changeShifts((shifts) => refresh(endJob(shifts, places), places, today()));
  const state = progress.store.getState();
  const due = isDue(state.shifts);
  if (due > 0) progress.rewardShift(rewardFor(state, vehicles, due));
}

/** Another shift at once, with other weather. */
export const nextShift = (games: readonly Sort[]): void => progress.changeShifts((shifts) => startShift(shifts, workplaces(games), today()));

/** What is not part of any shift is always open. */
export const canOpen = ({ slug, outside }: Sort): boolean => outside === true || isOpen(progress.store.getState().shifts, slug);

/** A task has ended in a game. `level` is the one it was played at. */
export const noteTask = ({ slug, outside }: Sort, level: number, solved: readonly Solved[]): void => {
  if (!outside) progress.changeShifts((shifts) => countTask(shifts, slug, solved.map(({ how }) => how), level));
};
