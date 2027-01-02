import type { Language } from '../../language';
import { problemText } from '../../maths';
import { lessonOf, lineLesson } from '../../teach';
import type { Lesson } from '../../teach';
import type { Shot, SumShot } from './rules';

/** The picture that helps. */
export const lessonFor = (shot: Shot, language: Language): Lesson => (shot.kind === 'line' ? lineLesson(shot.target, shot.max, language) : lessonOf(shot.problem, language));

/** The equation with its answer. What was to be found roughly is written as it is, because then the two sides are equal. */
const hit = ({ kind, problem }: Exclude<Shot, { kind: 'line' }>): string => {
  const line = problemText(problem, String(problem.answer));
  return kind === 'estimate' ? line.replace('≈', '=') : line;
};

const nb = {
  /** What the player is told and asked. */
  task: (shot: Shot): string => (shot.kind === 'line' ? `Sett siktet der ${shot.target} er, og skyt.` : nb.sum(shot)),
  sum: ({ kind, problem, target, start, step, known }: SumShot): string => {
    const { b } = problem;
    switch (kind) {
      case 'more': return `Vinsjen står på ${start} m. Containerne er ${target} m unna. Hvor mange meter mer?`;
      case 'less': return `Vinsjen står på ${start} m. Containerne er ${target} m unna. Hvor mange meter mindre?`;
      case 'out': return `Containerne lå på ${known} m. De drev ${b} m lenger ut. Hvor er de nå?`;
      case 'in': return `Containerne lå på ${known} m. De drev ${b} m nærmere. Hvor er de nå?`;
      case 'turns': return `En runde med sveiva gir ${step} m. Containerne er ${target} m unna. Hvor mange runder?`;
      case 'buoys': return `Det er ${b} m mellom bøyene. Containerne er ved bøye ${problem.a}. Hvor langt er det?`;
      case 'twice': return `Forrige skudd gikk ${known} m. Nå er det dobbelt så langt.`;
      case 'half': return `Forrige skudd gikk ${known} m. Nå er det halvparten så langt.`;
      case 'round':
        return target % 10 === 5
          ? `Containerne begynner ved ${target} m. Sveiva stopper bare på hele tiere. Rund opp.`
          : `Containerne er ${target} m unna. Sveiva stopper bare på hele tiere. Kom så nær du kan.`;
      case 'estimate':
        return `Containerne lå på ${known} m. De drev ${b} m ${problem.operation === 'estimate-plus' ? 'lenger ut' : 'nærmere'}. Omtrent hvor er de nå?`;
    }
  },
  solved: (shot: Shot): string => (shot.kind === 'line' ? `Treff! Der er ${shot.target}.` : `Treff! ${hit(shot)}`),
  /** The same line for the voice. */
  spoken: (line: string): string =>
    line
      .replace(/ m(?=[ .,])/g, ' meter')
      .replace(' = ', ' er ').replace(' ≈ ', ' er omtrent ').replace(' + ', ' pluss ').replace(' − ', ' minus ').replace(' × ', ' ganger ').replace(' : ', ' delt på '),
  scene: (task: string): string => `Katapulten på kaia. ${task}`,
  level: (level: number, at: number, of: number): string => `Nivå ${level}, skudd ${at} av ${of}`,
  turns: 'runder',
  /** The name of a lever, such as `Minus 10`. */
  lever: (by: number): string => `${by < 0 ? 'Minus' : 'Pluss'} ${Math.abs(by)}`,
  winch: 'Vinsj',
  winchAt: 'Vinsjen',
  fire: 'Skyt',
  aim: (max: number): string => `Siktet, fra 0 til ${max}`,
};

const en: typeof nb = {
  task: (shot) => (shot.kind === 'line' ? `Put the aim where ${shot.target} is, and fire.` : en.sum(shot)),
  sum: ({ kind, problem, target, start, step, known }) => {
    const { b } = problem;
    switch (kind) {
      case 'more': return `The winch is at ${start} m. The containers are ${target} m away. How many metres more?`;
      case 'less': return `The winch is at ${start} m. The containers are ${target} m away. How many metres less?`;
      case 'out': return `The containers were at ${known} m. They drifted ${b} m further out. Where are they now?`;
      case 'in': return `The containers were at ${known} m. They drifted ${b} m closer. Where are they now?`;
      case 'turns': return `One turn of the crank gives ${step} m. The containers are ${target} m away. How many turns?`;
      case 'buoys': return `The buoys are ${b} m apart. The containers are at buoy ${problem.a}. How far is that?`;
      case 'twice': return `The last shot went ${known} m. Now it is twice as far.`;
      case 'half': return `The last shot went ${known} m. Now it is half as far.`;
      case 'round':
        return target % 10 === 5
          ? `The containers start at ${target} m. The crank only stops at whole tens. Round up.`
          : `The containers are ${target} m away. The crank only stops at whole tens. Get as close as you can.`;
      case 'estimate':
        return `The containers were at ${known} m. They drifted ${b} m ${problem.operation === 'estimate-plus' ? 'further out' : 'closer'}. About where are they now?`;
    }
  },
  solved: (shot) => (shot.kind === 'line' ? `Hit! That is ${shot.target}.` : `Hit! ${hit(shot)}`),
  spoken: (line) =>
    line
      .replace(/(\d+) m(?=[ .,])/g, (_, n) => `${n} ${n === '1' ? 'metre' : 'metres'}`)
      .replace(' = ', ' is ').replace(' ≈ ', ' is about ').replace(' + ', ' plus ').replace(' − ', ' minus ').replace(' × ', ' times ').replace(' : ', ' divided by '),
  scene: (task) => `The catapult on the quay. ${task}`,
  level: (level, at, of) => `Level ${level}, shot ${at} of ${of}`,
  turns: 'turns',
  lever: (by) => `${by < 0 ? 'Minus' : 'Plus'} ${Math.abs(by)}`,
  winch: 'Winch',
  winchAt: 'The winch',
  fire: 'Fire',
  aim: (max) => `The aim, from 0 to ${max}`,
};

export const WORDS = { nb, en };
