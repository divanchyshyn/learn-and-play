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

/** A ship's bell under water: two and two strokes. */
function shipsBell(delay: number): void {
  [0, 0.35, 1.3, 1.65].forEach((at) => {
    for (const [times, part] of [[1, 1], [2.02, 0.6], [2.98, 0.35], [4.1, 0.15]] as const) tone({ frequency: 520 * times, delay: delay + at, duration: 1.9 / Math.sqrt(times), volume: 0.05 * part });
  });
}

/** The song of a humpback whale: long notes that slide up and down. */
function whaleSong(delay: number): void {
  for (const [at, from, to, duration] of [[0, 180, 320, 1.5], [1.7, 340, 150, 1.9], [3.9, 220, 430, 1.1], [5.2, 420, 190, 2.2]] as const) {
    tone({ frequency: from, to, delay: delay + at, duration, volume: 0.09 });
    tone({ frequency: from * 2.01, to: to * 2.01, delay: delay + at + 0.05, duration, volume: 0.03 });
  }
}

/** Something large and quiet: a wide chord that swells and fades. */
function wonder(delay: number): void {
  [110, 165, 220, 277, 415, 554].forEach((frequency, i) => {
    for (const beat of [0, 0.7]) tone({ frequency: frequency + beat, delay: delay + i * 0.45, duration: 5.5 - i * 0.4, volume: 0.045 / (1 + i * 0.25) });
  });
}

/** What answers when a place is found for the first time. */
export const ANSWERS: Partial<Record<Place, () => void>> = { town: () => bells(1), ferry: () => horn(1), ship: () => shipsBell(1), whale: () => whaleSong(0.8), space: () => wonder(0.6) };
