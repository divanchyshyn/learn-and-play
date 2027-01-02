import { SPOTS, EXPOSED } from '../base/spots';
import type { Game } from '../games/registry';
import { openSkills, resting, skillOf, STRANDS } from '../maths';
import type { Solved } from '../maths';
import { dateOf, progress } from '../progress';
import type { ProgressStore } from '../progress';
import { rewardFor } from './reward';
import { CHOICE, countTask, endJob, isDue, isOpen, masteredIn, refresh, startShift } from './rules';
import type { Workplace } from './rules';

/** Between the rules of a shift and the saved progress. */

type Sort = Pick<Game, 'slug' | 'skills' | 'alike' | 'outside'>;

/** The games that are part of shifts, with what the rules need to know about each. */
export function workplaces(games: readonly Sort[], { store, course: courseOf }: ProgressStore = progress): Workplace[] {
  const { memory } = store.getState();
  const course = courseOf();
  const rests = resting(memory, course);
  const all = openSkills(memory, course);
  const opened = new Set(all);
  const practised = new Set(all.filter((id) => !rests.has(id)));
  const places = games.filter(({ outside }) => !outside).map(({ slug, skills, alike }) => ({
    slug, strand: skillOf(skills[0]).strand, ...(alike !== undefined && { alike }),
    ready: skills.some((id) => practised.has(id)), rests: skills.some((id) => opened.has(id)),
    closedBy: (Object.hasOwn(SPOTS, slug) ? SPOTS[slug]!.closedBy : undefined) ?? EXPOSED,
  }));
  // A job offers two places of the same strand, so that every strand has its turn whichever is taken. When too many of them are
  // tired they are open all the same, and give the easiest there is.
  const few = new Set(STRANDS.filter((strand) => places.filter((place) => place.strand === strand && place.ready).length < CHOICE));
  return places.map(({ rests: tired, ...place }) => ({ ...place, ready: place.ready || (tired && few.has(place.strand)) }));
}

const today = (): string => dateOf(new Date());

/** When the app opens: there is a shift, and it is today's or one that has begun. */
export const openHarbour = (games: readonly Sort[]): void => progress.changeShifts((shifts) => refresh(shifts, workplaces(games), today()));

/**
 * When the base is shown: a job that is over makes room for the next, and a finished shift is paid. `vehicles` are those that
 * can be taken out, the newest first. Doing it twice changes nothing more. The simulated players come home with their own progress.
 */
export function comeHome(games: readonly (Sort & Pick<Game, 'levels'>)[], vehicles: readonly string[], of: ProgressStore = progress, date = today()): void {
  const places = workplaces(games, of);
  const before = of.store.getState().shifts;
  const mastered = before.jobs > 0 && before.now ? masteredIn(before.now) : null;
  const game = games.find(({ slug }) => slug === mastered);
  // A job is shorter than a level, so a level would never grow otherwise. The game may have opened the next one itself.
  if (game && of.levelOf(game.slug) === before.now!.job!.level) of.reachLevel(game.slug, Math.min(game.levels, before.now!.job!.level + 1));
  of.changeShifts((shifts) => refresh(endJob(shifts, places), places, date));
  const state = of.store.getState();
  const due = isDue(state.shifts);
  if (due > 0) of.rewardShift(rewardFor(state, vehicles, due));
}

/** Another shift at once, with other weather. */
export const nextShift = (games: readonly Sort[]): void => progress.changeShifts((shifts) => startShift(shifts, workplaces(games), today()));

/** What is not part of any shift is always open. */
export const canOpen = ({ slug, outside }: Sort): boolean => outside === true || isOpen(progress.store.getState().shifts, slug);

/** A task has ended in a game. `level` is the one it was played at. */
export const noteTask = ({ slug, outside }: Sort, level: number, solved: readonly Solved[]): void => {
  if (!outside) progress.changeShifts((shifts) => countTask(shifts, slug, solved.map(({ how }) => how), level));
};
