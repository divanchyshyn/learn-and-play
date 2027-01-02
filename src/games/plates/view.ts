import { PerspectiveCamera, Vector3 } from 'three';
import { framing } from '../../three/framing';
import type { P2 } from './flat';
import type { Box } from './picture';

/** The same as the camera of `Stage`. */
const FOV = 35;
/** Degrees to the side and above: enough to see how thick the steel is, and so little that shapes look as they are. */
const AROUND = 9;
const ABOVE = 5;

/** A camera that sees all of the frame, in the metres of the picture. */
export function cameraFor([left, low, right, high]: Box, aspect: number): PerspectiveCamera {
  const { position, target } = framing({ size: [right - left, high - low, 0.5], center: [(left + right) / 2, (low + high) / 2, 0.4], around: AROUND, above: ABOVE, margin: 1.01 }, FOV, aspect);
  const camera = new PerspectiveCamera(FOV, aspect, 0.1, 1500);
  camera.position.copy(position);
  camera.lookAt(target);
  camera.updateMatrixWorld();
  return camera;
}

/** Where a point is in the picture, in hundredths of its width and height from the upper left corner. */
export function onScreen(camera: PerspectiveCamera): (point: P2, z: number) => P2 {
  const at = new Vector3();
  return ([x, y], z) => {
    at.set(x, y, z).project(camera);
    return [(at.x + 1) * 50, (1 - at.y) * 50];
  };
}
