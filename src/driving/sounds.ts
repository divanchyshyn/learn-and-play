import { noise, tone } from '../ui';
import type { Place } from './world';

/** The ferry's horn: two deep notes that beat against each other. */
export function horn(delay = 0, volume = 0.1): void {
  for (const [frequency, part] of [[146, 1], [184, 0.8], [292, 0.3]] as const) tone({ frequency, delay, duration: 1.5, shape: 'sawtooth', volume: volume * part * 0.45 });
  noise({ frequency: 420, delay, duration: 1.3, volume: volume * 0.12 });
}

/** Three church bells that ring in turn, from far away. */
function bells(delay: number): void {
  [392, 494, 587, 392, 494, 587, 392].forEach((frequency, i) => {
    // The overtones of a bell: a minor third above, the fifth, and the octave.
    for (const [times, part] of [[1, 1], [1.2, 0.5], [1.5, 0.35], [2, 0.6], [2.7, 0.2]] as const) tone({ frequency: frequency * times, delay: delay + i * 0.55, duration: 2.4 / Math.sqrt(times), volume: 0.035 * part });
  });
}

/** What answers when a place is found for the first time. */
export const ANSWERS: Partial<Record<Place, () => void>> = { town: () => bells(1), ferry: () => horn(1) };
