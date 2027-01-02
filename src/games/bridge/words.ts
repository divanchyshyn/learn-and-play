import type { Language } from '../../language';
import { problemOf, problemText } from '../../maths';
import { lessonOf, partsLesson } from '../../teach';
import type { Lesson } from '../../teach';
import { chosenBeams, rightChoice, spanOf } from './rules';
import type { Bridge, Choice } from './rules';

/** The picture that helps, when `start` is what is chosen at the second try. */
export function lessonFor(bridge: Bridge, start: Choice, language: Language): Lesson {
  const right = rightChoice(bridge, start);
  if (bridge.kind === 'equal' && bridge.problem.operation !== 'double' && 'length' in right) return lessonOf(problemOf('divide', bridge.gap, right.length), language);
  if (bridge.kind !== 'mixed') return lessonOf(bridge.problem, language);
  const beams = chosenBeams(bridge, right);
  if (bridge.laid > 0 && beams.length === 1) return lessonOf(problemOf('plus', bridge.laid, beams[0]!, 'b'), language);
  const there = chosenBeams(bridge, start).length;
  return partsLesson(bridge.gap, [...(bridge.laid > 0 ? [bridge.laid] : []), ...beams.slice(0, there)], beams.slice(there), language);
}

/** What the player has put together: `8 + 7`, `7 × 8` or `13 − 5`. */
export function sumOf(bridge: Bridge, choice: Choice): string {
  if ('off' in choice) return bridge.kind === 'cut' ? `${bridge.beam} − ${choice.off || '?'}` : '';
  if ('count' in choice) return `${choice.count || '?'} × ${choice.length || '?'}`;
  const beams = chosenBeams(bridge, choice);
  const laid = bridge.kind === 'mixed' ? bridge.laid : 0;
  return laid > 0 ? [laid, ...(beams.length > 0 ? beams : ['?'])].join(' + ') : beams.join(' + ');
}

function equation(bridge: Bridge, choice: Choice): string {
  const beams = chosenBeams(bridge, choice);
  if (bridge.kind === 'mixed' && bridge.laid > 0 && beams.length === 1) return problemText(problemOf('plus', bridge.laid, beams[0]!), String(bridge.gap));
  return `${sumOf(bridge, choice)} = ${spanOf(bridge)}`;
}

const nb = {
  /** What the player is told and asked. */
  task: (bridge: Bridge): string => {
    switch (bridge.kind) {
      case 'mixed':
        if (bridge.laid === 0) return `Åpningen er ${bridge.gap} m. Velg bjelker som fyller den helt.`;
        return `Åpningen er ${bridge.gap} m. ${bridge.laid} m er bygd. ${bridge.way.length === 1 ? 'Hvilken bjelke passer?' : 'Velg bjelker til resten.'}`;
      case 'equal': return `Åpningen er ${bridge.gap} m. Bruk like lange bjelker.`;
      case 'carry': return `Lastebilen veier ${bridge.weight} tonn. Hver bjelke bærer ${bridge.each} tonn. Hvor mange bjelker må til?`;
      case 'cut': return `Åpningen er ${bridge.gap} m. Bjelken er ${bridge.beam} m. Hvor mye skal kappes av?`;
    }
  },
  solved: (bridge: Bridge, choice: Choice): string => `Den holder! ${equation(bridge, choice)}`,
  /** The same line for the voice. */
  spoken: (line: string): string =>
    line.replace(/ m(?=[ .,])/g, ' meter').replaceAll(' + ', ' pluss ').replaceAll(' − ', ' minus ').replaceAll(' × ', ' ganger ').replaceAll(' = ', ' er '),
  scene: (task: string): string => `Et brusted i havna. ${task}`,
  level: (level: number, at: number, of: number): string => `Nivå ${level}, bru ${at} av ${of}`,
  beams: 'Bjelker',
  count: 'Antall bjelker',
  fewer: 'Én mindre',
  more: 'Én til',
  chosen: 'Regnestykket',
  lay: 'Legg brua',
  cut: 'Kapp',
};

const en: typeof nb = {
  task: (bridge) => {
    switch (bridge.kind) {
      case 'mixed':
        if (bridge.laid === 0) return `The gap is ${bridge.gap} m. Choose beams that fill it exactly.`;
        return `The gap is ${bridge.gap} m. ${bridge.laid} m is built. ${bridge.way.length === 1 ? 'Which beam fits?' : 'Choose beams for the rest.'}`;
      case 'equal': return `The gap is ${bridge.gap} m. Use beams of the same length.`;
      case 'carry': return `The lorry weighs ${bridge.weight} tonnes. Each beam holds ${bridge.each} tonnes. How many beams are needed?`;
      case 'cut': return `The gap is ${bridge.gap} m. The beam is ${bridge.beam} m. How much must be cut off?`;
    }
  },
  solved: (bridge, choice) => `It holds! ${equation(bridge, choice)}`,
  spoken: (line) =>
    line.replace(/(\d+) m(?=[ .,])/g, (_, n) => `${n} ${n === '1' ? 'metre' : 'metres'}`).replaceAll(' + ', ' plus ').replaceAll(' − ', ' minus ').replaceAll(' × ', ' times ').replaceAll(' = ', ' is '),
  scene: (task) => `A place for a bridge in the harbour. ${task}`,
  level: (level, at, of) => `Level ${level}, bridge ${at} of ${of}`,
  beams: 'Beams',
  count: 'Number of beams',
  fewer: 'One fewer',
  more: 'One more',
  chosen: 'The sum',
  lay: 'Lay the bridge',
  cut: 'Cut',
};

export const WORDS = { nb, en };
