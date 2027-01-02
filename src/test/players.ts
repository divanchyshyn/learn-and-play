import { workplaces, comeHome } from '../shift/shift';
import type { GameDefinition } from '../games/contract';
import { INSTALLED } from '../games/installed';
import { games } from '../games/registry';
import { createRng } from '../maths';
import type { How, Practice, Rng, SkillId } from '../maths';
import { TANK } from '../progress';
import { createProgress } from '../progress/store';
import type { ProgressStore } from '../progress/store';
import { activeShift, countTask, isOver, refresh, startShift } from '../shift/rules';
import type { Simulation, Task } from './simulation';

export interface SimulatedGame extends Pick<GameDefinition, 'skills' | 'levels' | 'paid' | 'worth' | 'alike'>, Simulation {
  slug: string;
}

const SIMULATIONS = import.meta.glob<{ default: Simulation }>('../games/*/simulate.ts', { eager: true });

/** Every game there is, with how it is played. */
export const simulated: readonly SimulatedGame[] = games.map(({ slug, skills, levels, paid, worth, alike }) => {
  const simulation = SIMULATIONS[`../games/${slug}/simulate.ts`]?.default;
  if (!simulation) throw new Error(`Add src/games/${slug}/simulate.ts, so that the simulated players can play it`);
  return { slug, skills, levels, ...(paid !== undefined && { paid }), ...(worth !== undefined && { worth }), ...(alike !== undefined && { alike }), ...simulation };
});

export interface Player {
  /** One who thinks: how often the first try is right, and the second after a miss. Null for one who only clicks. */
  thinks: { alone: number; helped: number } | null;
}

/** One who is sure of what is asked, one who thinks, one who has to practise, one who struggles, and one who is right half of the time. */
export const SURE: Player = { thinks: { alone: 0.95, helped: 0.8 } };
export const THINKER: Player = { thinks: { alone: 0.85, helped: 0.7 } };
export const LEARNER: Player = { thinks: { alone: 0.8, helped: 0.8 } };
export const STRUGGLER: Player = { thinks: { alone: 0.55, helped: 0.5 } };
export const HALF: Player = { thinks: { alone: 0.5, helped: 0.5 } };
/** One who takes the time, but does not know it: right one time in four. */
export const GUESSER: Player = { thinks: { alone: 0.25, helped: 0.25 } };
export const CLICKER: Player = { thinks: null };

/** Seconds a press without thought takes, with the picture that follows, and for the game to show how it is done. */
const PRESS = 5;
const SHOWS = 5;

/** How a task ends for a player, and how long it took. */
export function attempt({ thinks }: Player, { seconds, blind }: Task, rng: Rng): { how: How; seconds: number } {
  const [first, second] = thinks ? [thinks.alone, thinks.helped] : blind;
  const each = thinks ? seconds : PRESS;
  // The second try is shorter: the most of it is known.
  const again = thinks ? seconds / 2 : PRESS;
  if (rng.chance(first)) return { how: 'alone', seconds: each };
  if (rng.chance(second)) return { how: 'helped', seconds: each + again };
  return { how: thinks ? 'shown' : 'clicked', seconds: each + again + SHOWS };
}

export interface Played extends Practice {
  how: How;
  slug: string;
  task: Task;
  seconds: number;
  /** What the task paid, without what the shift gives. */
  kroner: number;
  /** The number of the shift, from 1. */
  shift: number;
}

export interface Visits {
  seed: number | string;
  games?: readonly SimulatedGame[];
  installed?: ReadonlySet<SkillId>;
  /** A saved file to go on from, instead of an empty memory. */
  from?: string;
  /** Which of the open places the player goes to. Left out: any of them. */
  chooses?: (open: readonly string[], rng: Rng) => string;
  /** The date where the player is. */
  today?: () => string;
}

/**
 * Somebody who plays one shift after the other, with the rules and the weather of `src/shift/`, and a memory that learns from every
 * task, as on a device. `next` plays one task. What a shift gives is used at once: kroner are kept, and fuel is burnt.
 */
export function visit(player: Player, { seed, games: some = simulated, installed = INSTALLED, from, chooses = (open, rng) => rng.pick(open), today = () => '2027-01-01' }: Visits) {
  const rng = createRng(`simulated ${seed}`);
  const progress = createProgress(null, { installed, today });
  if (from !== undefined) {
    progress.importFile(from);
    // The shift goes on, with the games that are here.
    progress.changeShifts((shifts) => refresh(shifts, workplaces(some, progress), today()));
  }
  const shiftsNow = () => progress.store.getState().shifts;
  let game: SimulatedGame | undefined;
  let left: Task[] = [];

  const next = (): Played => {
    while (!activeShift(shiftsNow())) progress.changeShifts((shifts) => startShift(shifts, workplaces(some, progress), today()));
    if (!game) {
      const slug = chooses(activeShift(shiftsNow())!.job.open, rng);
      game = some.find((one) => one.slug === slug)!;
      left = game.tasks(hostOf(progress, game, rng), Math.min(game.levels, progress.levelOf(slug)), rng);
    }
    const { slug, levels } = game;
    const level = Math.min(levels, progress.levelOf(slug));
    const task = left.shift();
    if (!task || task.problems.length === 0) throw new Error(`${slug} gives a task without a problem at level ${level}`);
    const { how, seconds } = attempt(player, task, rng);
    const { kroner } = progress.solveTask(task.problems.map((problem) => ({ problem, how })), game);
    const played: Played = { skill: task.problems[0]!.skill, fact: task.problems[0]!.fact, how, slug, task, seconds, kroner, shift: shiftsNow().nr };
    progress.changeShifts((shifts) => countTask(shifts, slug, task.problems.map(() => how), level));
    if (left.length === 0) progress.reachLevel(slug, Math.min(levels, level + 1));
    if (isOver(activeShift(shiftsNow())!)) {
      const launched = Object.entries(progress.store.getState().vehicles).filter(([, one]) => one.launched).map(([name]) => name).reverse();
      comeHome(some, launched, progress, today());
      for (const name of launched) progress.burnFuel(name, TANK);
      game = undefined;
    } else if (left.length === 0) {
      left = game.tasks(hostOf(progress, game, rng), Math.min(levels, progress.levelOf(slug)), rng);
    }
    return played;
  };
  return { progress, next, rng };
}

export interface Run {
  progress: ProgressStore;
  /** The first problem of every task, in order. */
  tasks: readonly Played[];
  /** What the tasks paid and how long they took. */
  kroner: number;
  seconds: number;
}

export interface Plan extends Visits {
  tasks: number;
  /** Called after each task. */
  after?: (progress: ProgressStore, tasks: number) => void;
}

/** So many tasks in a row. */
export function play(player: Player, { tasks: most, after, ...visits }: Plan): Run {
  const { progress, next } = visit(player, visits);
  const tasks: Played[] = [];
  let [kroner, seconds] = [0, 0];
  while (tasks.length < most) {
    const played = next();
    tasks.push(played);
    kroner += played.kroner;
    seconds += played.seconds;
    after?.(progress, tasks.length);
  }
  return { progress, tasks, kroner, seconds };
}

/** What a game gets to choose with, as from the app. */
export const hostOf = (progress: ProgressStore, { skills }: Pick<SimulatedGame, 'skills'>, rng: Rng): Parameters<Simulation['tasks']>[0] => ({
  chooseProblems: (count, only = skills) => progress.chooseProblems(only, count, rng.next()),
  choosePractice: (count, only = skills) => progress.choosePractice(only, count, rng.next()),
});
