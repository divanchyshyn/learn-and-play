import type { Bridge, Choice, Outcome } from './rules';
import { chosenBeams } from './rules';

/** The numbers the player has put together: `8 + 7`, or `7 × 8`. */
export function sumOf(bridge: Bridge, choice: Choice): string {
  if ('count' in choice) return `${choice.count} × ${choice.length}`;
  const beams = chosenBeams(bridge, choice);
  return [...(bridge.kind === 'mixed' && bridge.laid > 0 ? [bridge.laid] : []), ...beams].join(' + ');
}

const nb = {
  /** What the player is told and asked. */
  task: (bridge: Bridge): string => {
    switch (bridge.kind) {
      case 'mixed':
        return bridge.laid > 0
          ? `Åpningen er ${bridge.gap} m. ${bridge.laid} m er bygd. Velg bjelker til resten.`
          : `Åpningen er ${bridge.gap} m. Velg bjelker som fyller den helt.`;
      case 'equal': return `Åpningen er ${bridge.gap} m. Bruk like lange bjelker.`;
      case 'carry': return `Lastebilen veier ${bridge.weight} tonn. Hver bjelke bærer ${bridge.each} tonn. Hvor mange bjelker må til?`;
    }
  },
  /** What happened when it was laid. */
  result: (bridge: Bridge, choice: Choice, { total, off }: Outcome): string => {
    if (off === 0) return `Den holder! ${sumOf(bridge, choice)} = ${total}`;
    if (bridge.kind === 'carry') return `Brua bærer ${total} tonn. ${Math.abs(off)} tonn for ${off < 0 ? 'lite' : 'mye'}.`;
    return `Brua er ${total} m. ${Math.abs(off)} m for ${off < 0 ? 'kort' : 'lang'}.`;
  },
  /** The same line for the voice. */
  spoken: (line: string): string =>
    line.replace(/ m(?=[ .,])/g, ' meter').replaceAll(' + ', ' pluss ').replaceAll(' × ', ' ganger ').replace(' = ', ' er '),
  scene: (task: string): string => `Et brusted i havna. ${task}`,
  level: (level: number, at: number, of: number): string => `Nivå ${level}, bru ${at} av ${of}`,
  beams: 'Bjelker',
  count: 'Antall bjelker',
  fewer: 'Én mindre',
  more: 'Én til',
  chosen: 'Valgt',
  help: 'Hjelp',
  lay: 'Legg brua',
  next: 'Neste',
};

const en: typeof nb = {
  task: (bridge) => {
    switch (bridge.kind) {
      case 'mixed':
        return bridge.laid > 0
          ? `The gap is ${bridge.gap} m. ${bridge.laid} m is built. Choose beams for the rest.`
          : `The gap is ${bridge.gap} m. Choose beams that fill it exactly.`;
      case 'equal': return `The gap is ${bridge.gap} m. Use beams of the same length.`;
      case 'carry': return `The lorry weighs ${bridge.weight} tonnes. Each beam holds ${bridge.each} tonnes. How many beams are needed?`;
    }
  },
  result: (bridge, choice, { total, off }) => {
    if (off === 0) return `It holds! ${sumOf(bridge, choice)} = ${total}`;
    if (bridge.kind === 'carry') return `The bridge holds ${total} tonnes. That is ${Math.abs(off)} tonnes too ${off < 0 ? 'little' : 'much'}.`;
    return `The bridge is ${total} m. ${Math.abs(off)} m too ${off < 0 ? 'short' : 'long'}.`;
  },
  spoken: (line) =>
    line.replace(/(\d+) m(?=[ .,])/g, (_, n) => `${n} ${n === '1' ? 'metre' : 'metres'}`).replaceAll(' + ', ' plus ').replaceAll(' × ', ' times ').replace(' = ', ' is '),
  scene: (task) => `A place for a bridge in the harbour. ${task}`,
  level: (level, at, of) => `Level ${level}, bridge ${at} of ${of}`,
  beams: 'Beams',
  count: 'Number of beams',
  fewer: 'One fewer',
  more: 'One more',
  chosen: 'Chosen',
  help: 'Help',
  lay: 'Lay the bridge',
  next: 'Next',
};

export const WORDS = { nb, en };
