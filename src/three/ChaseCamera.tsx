import { useFrame, useThree } from '@react-three/fiber';
import { useRef } from 'react';
import { MathUtils, Vector3 } from 'three';

/** What the camera follows: its place, and its heading in radians, where 0 is towards the player and a quarter turn is to the right. */
export interface Followed {
  x: number;
  y: number;
  z: number;
  heading: number;
}

interface Props {
  follow: () => Followed;
  /** Metres behind it, above it, and how far ahead of it to look. */
  back: number;
  up: number;
  ahead: number;
  /** Follows at once, for those who prefer less swinging. */
  stiff?: boolean;
}

/** Stands behind something that moves, and turns a little later than it does. On an upright screen it stands further away. */
export function ChaseCamera({ follow, back, up, ahead, stiff = false }: Props) {
  const camera = useThree((state) => state.camera);
  const aspect = useThree((state) => state.size.width / Math.max(1, state.size.height));
  const heading = useRef<number | null>(null);
  const target = useRef(new Vector3());
  useFrame((_, delta) => {
    const { x, y, z, heading: goal } = follow();
    heading.current = heading.current === null || stiff ? goal : MathUtils.damp(heading.current, goal, 1.9, Math.min(delta, 0.1));
    const wide = MathUtils.clamp(0.95 / aspect, 1, 1.45);
    const [sin, cos] = [Math.sin(heading.current), Math.cos(heading.current)];
    camera.position.set(x - sin * back * wide, y + up * wide, z - cos * back * wide);
    // The controls cover the lower part of an upright screen, so the vehicle stays in the middle there.
    target.current.set(x + sin * ahead, y + (aspect < 1 ? 2 : 3), z + cos * ahead);
    camera.lookAt(target.current);
  });
  return null;
}
