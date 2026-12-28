import { Vector3 } from 'three';

export interface View {
  /** The box that must be seen: width, height and depth in metres. */
  size: readonly [number, number, number];
  /** The middle of that box. */
  center?: readonly [number, number, number];
  /** Degrees around it: 0 is from the front (+z), 90 from the right (+x). */
  around?: number;
  /** Degrees above the ground. */
  above?: number;
  /** 1.1 leaves a tenth free around it. */
  margin?: number;
}

/** Where the camera has to stand for the whole box to fit, whatever the shape of the screen. */
export function framing(view: View, fov: number, aspect: number): { position: Vector3; target: Vector3 } {
  const { size, center = [0, 0, 0], around = 30, above = 20, margin = 1.1 } = view;
  const [turn, tilt] = [(around * Math.PI) / 180, (above * Math.PI) / 180];
  const back = new Vector3(Math.sin(turn) * Math.cos(tilt), Math.sin(tilt), Math.cos(turn) * Math.cos(tilt));
  const right = new Vector3(Math.cos(turn), 0, -Math.sin(turn));
  const up = new Vector3().crossVectors(back, right);
  const slopeY = Math.tan((fov * Math.PI) / 360) / margin;
  const slopeX = slopeY * aspect;

  let distance = 0;
  for (const x of [-0.5, 0.5]) for (const y of [-0.5, 0.5]) for (const z of [-0.5, 0.5]) {
    const corner = new Vector3(x * size[0], y * size[1], z * size[2]);
    const reach = Math.max(Math.abs(corner.dot(right)) / slopeX, Math.abs(corner.dot(up)) / slopeY);
    distance = Math.max(distance, corner.dot(back) + reach);
  }
  const target = new Vector3(...center);
  return { position: back.multiplyScalar(distance).add(target), target };
}
