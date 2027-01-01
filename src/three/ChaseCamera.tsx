import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import { MathUtils, PerspectiveCamera, Vector3 } from 'three';
import type { Camera } from 'three';

/** What the camera follows: its place, and its heading in radians, where 0 is towards the player and a quarter turn is to the right. */
export interface Followed {
  x: number;
  y: number;
  z: number;
  heading: number;
  /** It moves, so the camera goes back behind it by itself. */
  moves?: boolean;
  /** The highest the camera gets, for what goes under water. */
  most?: number;
  /** The lowest it gets at a place, above the ground. */
  leastAt?: (x: number, z: number) => number;
  /** It can get below it, to look up at it. */
  under?: boolean;
  /** It looks down from this much higher, in radians, and sees this many degrees more. */
  raise?: number;
  wider?: number;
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

/** How far a pull across the whole picture turns the camera, in radians. */
const PULL = { around: 4.4, above: 3 };
/** It can look nearly straight up and down. */
const STEEPEST = 1.45;
/** But behind what is on the sea it never gets lower than this. Further up it stands still and turns. */
const LOWEST = 0.09;
/** Nothing comes closer to it than this many metres. The more it is, the closer things far away can be to each other without flickering. */
const NEAR = 0.5;
/** Seconds it goes on looking the other way after the finger is lifted. */
const RESTS = 2.5;

/** Degrees from the bottom of the picture to the top, as the camera had it at first. */
const ANGLE = 35;
function see(camera: Camera, wider: number): void {
  if (!(camera instanceof PerspectiveCamera) || camera.fov === ANGLE + wider) return;
  Object.assign(camera, { fov: ANGLE + wider });
  camera.updateProjectionMatrix();
}

/** A finger or the mouse that pulls the picture looks around: angles added to where the camera is by itself. */
function useLooking() {
  const canvas = useThree((state) => state.gl.domElement);
  const looking = useRef({ around: 0, above: 0, least: 0, most: 0, held: false, rest: 0 });
  useEffect(() => {
    const now = looking.current;
    let from: { id: number; x: number; y: number; around: number; above: number } | null = null;
    const down = (event: PointerEvent) => {
      if (from) return;
      from = { id: event.pointerId, x: event.clientX, y: event.clientY, around: now.around, above: now.above };
      now.held = true;
      canvas.setPointerCapture(event.pointerId);
      canvas.style.cursor = 'grabbing';
    };
    const move = (event: PointerEvent) => {
      if (event.pointerId !== from?.id) return;
      const { width, height } = canvas.getBoundingClientRect();
      now.around = from.around - ((event.clientX - from.x) / Math.min(width, height * 1.5)) * PULL.around;
      now.above = MathUtils.clamp(from.above + ((event.clientY - from.y) / height) * PULL.above, now.least, now.most);
    };
    const up = (event: PointerEvent) => {
      if (event.pointerId !== from?.id) return;
      from = null;
      now.held = false;
      now.rest = RESTS;
      // The short way back.
      now.around = Math.atan2(Math.sin(now.around), Math.cos(now.around));
      canvas.style.cursor = 'grab';
    };
    canvas.style.touchAction = 'none';
    canvas.style.cursor = 'grab';
    canvas.addEventListener('pointerdown', down);
    canvas.addEventListener('pointermove', move);
    canvas.addEventListener('pointerup', up);
    canvas.addEventListener('pointercancel', up);
    return () => {
      canvas.removeEventListener('pointerdown', down);
      canvas.removeEventListener('pointermove', move);
      canvas.removeEventListener('pointerup', up);
      canvas.removeEventListener('pointercancel', up);
    };
  }, [canvas]);
  return looking;
}

/**
 * Stands behind something that moves, and turns a little later than it does. On an upright screen it stands further
 * away. The player can pull the picture to look around: it stays there while the vehicle lies still, and goes back
 * behind it a moment after it moves on.
 */
export function ChaseCamera({ follow, back, up, ahead, stiff = false }: Props) {
  const camera = useThree((state) => state.camera);
  const aspect = useThree((state) => state.size.width / Math.max(1, state.size.height));
  const heading = useRef<number | null>(null);
  const target = useRef(new Vector3());
  const above = Math.atan2(up, back);
  // What the mirror of the sea leaves out: foam, beams of light and clouds.
  useEffect(() => {
    camera.layers.enable(1);
    return () => camera.layers.disable(1);
  }, [camera]);
  useEffect(() => {
    if (!(camera instanceof PerspectiveCamera)) return;
    const { near } = camera;
    const from = (metres: number): void => {
      Object.assign(camera, { near: metres });
      camera.updateProjectionMatrix();
    };
    from(NEAR);
    return () => from(near);
  }, [camera]);
  const looking = useLooking();
  useFrame((_, delta) => {
    const { x, y, z, heading: goal, moves = true, most = Infinity, leastAt, under = false, raise = 0, wider = 0 } = follow();
    see(camera, wider);
    const seconds = Math.min(delta, 0.1);
    heading.current = heading.current === null || stiff ? goal : MathUtils.damp(heading.current, goal, 1.9, seconds);
    const look = looking.current;
    look.least = -STEEPEST - above - raise;
    look.most = STEEPEST - above - raise;
    if (!look.held && moves) {
      look.rest = Math.max(0, look.rest - seconds);
      if (look.rest === 0) {
        look.around = MathUtils.damp(look.around, 0, 1.6, seconds);
        look.above = MathUtils.damp(look.above, 0, 1.6, seconds);
      }
    }
    const far = Math.hypot(back, up) * MathUtils.clamp(0.95 / aspect, 1, 1.45);
    const [at, high] = [heading.current + look.around, MathUtils.clamp(above + look.above + raise, -STEEPEST, STEEPEST)];
    const stands = under ? high : Math.max(LOWEST, high);
    const [sin, cos] = [Math.sin(at), Math.cos(at)];
    camera.position.set(x - sin * Math.cos(stands) * far, y + Math.sin(stands) * far, z - cos * Math.cos(stands) * far);
    const { position } = camera;
    position.setY(Math.min(most, Math.max(position.y, leastAt?.(position.x, position.z) ?? -Infinity)));
    // Looking around is around the vehicle itself. The controls cover the lower part of an upright screen, so it stays in the middle there.
    const lead = ahead * Math.max(0, Math.cos(look.around));
    target.current.set(x + Math.sin(heading.current) * lead, y + (aspect < 1 ? 2 : 3), z + Math.cos(heading.current) * lead);
    camera.lookAt(target.current);
    // What it could not do by going lower, it does by turning up.
    const is = Math.asin(MathUtils.clamp((position.y - y) / far, -1, 1));
    camera.rotateX(MathUtils.clamp(is - high, 0, Math.max(0, LOWEST - high)));
  });
  return null;
}
