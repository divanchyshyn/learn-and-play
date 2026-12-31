import { OrbitControls } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import { MathUtils, PerspectiveCamera, Vector3 } from 'three';
import { useReducedMotion } from '../ui/useReducedMotion';
import { framing } from './framing';
import type { View } from './framing';
import type { Point } from './shapes';

/**
 * Keeps a box in the picture on every screen shape. When the view changes, the
 * camera glides there, or cuts if the player prefers less movement.
 * `orbit` lets the player turn and zoom, within limits. `follow` gives a new
 * centre in every picture, for something that moves.
 */
export function FitCamera({ orbit = false, follow, ...view }: View & { orbit?: boolean; follow?: () => Point }) {
  const camera = useThree((state) => state.camera);
  const invalidate = useThree((state) => state.invalidate);
  const aspect = useThree((state) => state.size.width / Math.max(1, state.size.height));
  const cut = useReducedMotion();
  const fov = camera instanceof PerspectiveCamera ? camera.fov : 40;

  // As text, so that a new object with the same numbers does not move the camera.
  const wanted = JSON.stringify(view);
  const box = useMemo(() => JSON.parse(wanted) as View, [wanted]);
  const goal = useMemo(() => framing(box, fov, aspect), [box, fov, aspect]);
  const looksAt = useRef<Vector3 | null>(null);
  const arrived = useRef(false);

  useEffect(() => {
    arrived.current = false;
    invalidate();
  }, [goal, invalidate]);

  useFrame((_, delta) => {
    if (arrived.current && !follow) return;
    const { position, target: middle } = follow ? framing({ ...box, center: follow() }, fov, aspect) : goal;
    const target = (looksAt.current ??= middle.clone());
    const first = camera.userData.placed !== true;
    camera.userData.placed = true;
    if (first || cut) {
      camera.position.copy(position);
      target.copy(middle);
      arrived.current = true;
    } else {
      const part = 1 - Math.exp(-4 * MathUtils.clamp(delta, 0, 0.1));
      camera.position.lerp(position, part);
      target.lerp(middle, part);
      arrived.current = camera.position.distanceTo(position) < 0.001;
      invalidate();
    }
    camera.lookAt(target);
  });

  if (!orbit) return null;
  const distance = goal.position.distanceTo(goal.target);
  return (
    <OrbitControls
      target={goal.target}
      enablePan={false}
      minDistance={distance * 0.5}
      maxDistance={distance * 1.4}
      minPolarAngle={0.3}
      maxPolarAngle={Math.PI / 2 - 0.03}
      onStart={() => {
        arrived.current = true;
      }}
    />
  );
}
