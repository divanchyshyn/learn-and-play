import type { Bridge, Choice, Outcome } from './rules';
import { chosenBeams } from './rules';

/** What the player is told and asked. */
export function task(bridge: Bridge): string {
  switch (bridge.kind) {
    case 'mixed':
      return bridge.laid > 0
        ? `Åpningen er ${bridge.gap} m. ${bridge.laid} m er bygd. Velg bjelker til resten.`
        : `Åpningen er ${bridge.gap} m. Velg bjelker som fyller den helt.`;
    case 'equal': return `Åpningen er ${bridge.gap} m. Bruk like lange bjelker.`;
    case 'carry': return `Lastebilen veier ${bridge.weight} tonn. Hver bjelke bærer ${bridge.each} tonn. Hvor mange bjelker må til?`;
  }
}

/** The numbers the player has put together: `8 + 7`, or `7 × 8`. */
export function sumOf(bridge: Bridge, choice: Choice): string {
  if ('count' in choice) return `${choice.count} × ${choice.length}`;
  const beams = chosenBeams(bridge, choice);
  return [...(bridge.kind === 'mixed' && bridge.laid > 0 ? [bridge.laid] : []), ...beams].join(' + ');
}

/** What happened when it was laid. */
export function result(bridge: Bridge, choice: Choice, { total, off }: Outcome): string {
  if (off === 0) return `Den holder! ${sumOf(bridge, choice)} = ${total}`;
  if (bridge.kind === 'carry') return `Brua bærer ${total} tonn. ${Math.abs(off)} tonn for ${off < 0 ? 'lite' : 'mye'}.`;
  return `Brua er ${total} m. ${Math.abs(off)} m for ${off < 0 ? 'kort' : 'lang'}.`;
}

/** The same line for the voice. */
export const spoken = (line: string): string =>
  line.replace(/ m(?=[ .,])/g, ' meter').replaceAll(' + ', ' pluss ').replaceAll(' × ', ' ganger ').replace(' = ', ' er ');
