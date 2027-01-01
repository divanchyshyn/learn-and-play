import type { GameDefinition } from '../games/contract';
import { INSTALLED } from '../games/installed';
import { games } from '../games/registry';
import { createRng, skillOf, SKILLS } from '../maths';
import type { How, Practice, Rng, SkillId, Strand, TopicId } from '../maths';
import { createProgress } from '../progress/store';
import type { ProgressStore } from '../progress/store';
import { defineSimulation } from './simulation';
import type { Simulation, Task } from './simulation';

export interface SimulatedGame extends Pick<GameDefinition, 'skills' | 'levels' | 'paid'>, Simulation {
  slug: string;
}

const SIMULATIONS = import.meta.glob<{ default: Simulation }>('../games/*/simulate.ts', { eager: true });

/** Every game there is, with how it is played. */
export const simulated: readonly SimulatedGame[] = games.map(({ slug, skills, levels, paid }) => {
  const simulation = SIMULATIONS[`../games/${slug}/simulate.ts`]?.default;
  if (!simulation) throw new Error(`Add src/games/${slug}/simulate.ts, so that the simulated players can play it`);
  return { slug, skills, levels, paid, ...simulation };
});

/** What the games that are not made yet will practise. */
const PLANNED: Readonly<Record<string, readonly TopicId[]>> = {
  line: ['line'], balance: ['balance'], sonar: ['map'], plates: ['shapes'], stack: ['building'], signals: ['patterns'], clock: ['time'],
};

/**
 * Stand-ins for them, so that the whole ladder can be climbed already. Each goes away by itself when a real game lists its
 * skills.
 */
export const pretended: readonly SimulatedGame[] = Object.entries(PLANNED).flatMap(([slug, topics]): SimulatedGame[] => {
  const [first, ...others] = SKILLS.filter(({ id, topic }) => topics.includes(topic) && !INSTALLED.has(id)).map(({ id }) => id);
  return first === undefined ? [] : [{
    slug: `pretend-${slug}`, skills: [first, ...others], levels: 20,
    ...defineSimulation({
      tasks: ({ choosePractice }) => choosePractice(4).map((practice) => ({ problems: [practice], seconds: skillOf(practice.skill).stage === 1 ? 20 : 30, offered: [], blind: [0.08, 0.1] })),
    }),
  }];
});

/** All that is planned, and the progress of somebody who has all of it. */
export const everyGame: readonly SimulatedGame[] = [...simulated, ...pretended];
export const everySkill: ReadonlySet<SkillId> = new Set<SkillId>([...INSTALLED, ...pretended.flatMap(({ skills }) => skills)]);

export interface Player {
  /** One who thinks: how often the first try is right, and the second after a miss. Null for one who only clicks. */
  thinks: { alone: number; helped: number } | null;
}

export const THINKER: Player = { thinks: { alone: 0.85, helped: 0.7 } };
export const STRUGGLER: Player = { thinks: { alone: 0.55, helped: 0.5 } };
export const CLICKER: Player = { thinks: null };

/** Seconds a press without thought takes, with the picture that follows, and for the game to show how it is done. */
const PRESS = 5;
const SHOWS = 5;

/** How a task ends for a player, and how long it took. */
export function attempt({ thinks }: Player, { seconds, blind }: Task, rng: Rng, endless = false): { how: How; seconds: number } {
  const [first, second] = thinks ? [thinks.alone, thinks.helped] : blind;
  const each = thinks ? seconds : PRESS;
  // The second try is shorter: the most of it is known.
  const again = thinks ? seconds / 2 : PRESS;
  if (rng.chance(first)) return { how: 'alone', seconds: each };
  let tries = 1;
  while (endless && !rng.chance(second)) tries += 1;
  if (endless || rng.chance(second)) return { how: 'helped', seconds: each + tries * again };
  return { how: thinks ? 'shown' : 'clicked', seconds: each + again + SHOWS };
}

export interface Played extends Practice {
  how: How;
  slug: string;
}

export interface Run {
  progress: ProgressStore;
  /** The first problem of every task, in order. */
  tasks: readonly Played[];
  kroner: number;
  seconds: number;
}

export interface Plan {
  tasks: number;
  seed: number | string;
  games?: readonly SimulatedGame[];
  installed?: ReadonlySet<SkillId>;
  /** A saved file to go on from, instead of an empty memory. */
  from?: string;
  /** Called after each task. */
  after?: (progress: ProgressStore, tasks: number) => void;
}

const JOB = 4;

/** The games in the order of a shift, as in `docs/LEARNING.md`: one with numbers, one with space or patterns in turn, and one that is free. */
function turns(some: readonly SimulatedGame[], rng: Rng): () => SimulatedGame {
  const of = (...strands: readonly Strand[]): readonly SimulatedGame[] => {
    const fit = some.filter(({ skills }) => strands.includes(skillOf(skills[0]).strand));
    return fit.length > 0 ? fit : some;
  };
  const kinds = [of('number'), of('space'), some, of('number'), of('pattern'), some];
  let [done, game] = [0, some[0]!];
  return () => {
    if (done % JOB === 0) game = rng.pick(kinds[(done / JOB) % kinds.length]!);
    done += 1;
    return game;
  };
}

/** Plays tasks in shifts, from an empty memory that learns from every one of them, as on a device. */
export function play(player: Player, { tasks: most, seed, games: some = everyGame, installed = everySkill, from, after }: Plan): Run {
  const rng = createRng(`simulated ${seed}`);
  const progress = createProgress(null, { installed, today: () => '2027-01-01' });
  if (from !== undefined) progress.importFile(from);
  const begun = new Map<string, { left: Task[]; level: number }>();
  const tasks: Played[] = [];
  const next = turns(some, rng);
  let [kroner, spent] = [0, 0];
  while (tasks.length < most) {
    const game = next();
    let now = begun.get(game.slug);
    if (!now) begun.set(game.slug, now = { left: [], level: 0 });
    if (now.left.length === 0) {
      now.level = Math.min(game.levels, now.level + 1);
      now.left = game.tasks(hostOf(progress, game, rng), now.level, rng);
    }
    const task = now.left.shift()!;
    const { how, seconds } = attempt(player, task, rng, game.endless);
    kroner += progress.solveTask(task.problems.map((problem) => ({ problem, how })), game.paid).kroner;
    spent += seconds;
    tasks.push({ skill: task.problems[0]!.skill, fact: task.problems[0]!.fact, how, slug: game.slug });
    after?.(progress, tasks.length);
  }
  return { progress, tasks, kroner, seconds: spent };
}

/** What a game gets to choose with, as from the app. */
export const hostOf = (progress: ProgressStore, { skills }: Pick<SimulatedGame, 'skills'>, rng: Rng): Parameters<Simulation['tasks']>[0] => ({
  chooseProblems: (count, only = skills) => progress.chooseProblems(only, count, rng.next()),
  choosePractice: (count, only = skills) => progress.choosePractice(only, count, rng.next()),
});
