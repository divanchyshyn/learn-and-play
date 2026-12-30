import { glide } from './floating';
import type { Hull, HullShape } from './floating';

/** A loose barge without an engine. It lies where it is pushed. */
export const BARGE: HullShape = {
  fenders: [{ ahead: 5, radius: 3.1 }, { ahead: 0, radius: 3.1 }, { ahead: -5, radius: 3.1 }],
  drag: { along: 0.28, across: 0.6, spin: 0.9 },
  mass: 3,
};
/** Outside the quay, in sight of the berths. */
export const ADRIFT: Hull = { x: 62, z: -64, heading: 1.9, vx: 0, vz: 0, spin: 0 };

export const drift = (barge: Hull, seconds: number): Hull => glide(barge, BARGE, 0, 0, seconds);
