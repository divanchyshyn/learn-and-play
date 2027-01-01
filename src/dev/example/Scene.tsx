import { useFrame, useThree } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import type { Group } from 'three';
import { Concrete, FitCamera, Paint, paint, Sign, Stage, Steel } from '../../three';

/** The whole gap is always this long in the scene, however many metres it stands for. */
const LENGTH = 10;
/** Seconds it takes to lower a piece into the gap. */
export const LOWERED = 0.8;
const HEIGHT = 2.2;

interface Props {
  gap: number;
  laid: number;
  /** The piece that was put in, or null before that. */
  piece: number | null;
  /** The right piece, when the game shows how it is done. */
  shown: number | null;
  /** Nothing moves: the piece is there at once. */
  calm: boolean;
  label: string;
}

function Pipe({ from, length, colour }: { from: number; length: number; colour?: string }) {
  return (
    <mesh position={[from + length / 2, 1, 0]} rotation-z={Math.PI / 2} castShadow receiveShadow>
      <cylinderGeometry args={[0.32, 0.32, Math.max(0.01, length - 0.04), 48]} />
      {colour ? <Paint colour={colour} /> : <Steel />}
    </mesh>
  );
}

/** Comes down into the gap. Give it a new `key` for every piece. */
function Lowered({ calm, wait = 0, children }: { calm: boolean; wait?: number; children: React.ReactNode }) {
  const group = useRef<Group>(null);
  const time = useRef(-wait);
  const invalidate = useThree((state) => state.invalidate);
  useEffect(() => invalidate(), [invalidate]);
  useFrame((_, seconds) => {
    if (!group.current || calm || time.current >= LOWERED) return;
    // The first picture after a pause can say that a long time has passed.
    time.current += Math.min(seconds, 0.05);
    const left = 1 - Math.min(1, Math.max(0, time.current) / LOWERED);
    group.current.position.y = HEIGHT * left * left;
    invalidate();
  });
  return <group ref={group} position-y={calm ? 0 : HEIGHT}>{children}</group>;
}

export function Scene({ gap, laid, piece, shown, calm, label }: Props) {
  const scale = LENGTH / gap;
  const start = -LENGTH / 2;
  const now = shown ?? piece;
  // A piece that is far too long stops at the edge of the picture.
  const length = now === null ? 0 : Math.min(now * scale, LENGTH);
  return (
    <Stage
      still
      label={label}
      fallback={<p>{laid} m + {now ?? '?'} m : {gap} m</p>}
    >
      <FitCamera size={[LENGTH + 2.5, 3.5, 2]} center={[0, 1.2, 0]} around={18} above={16} />
      <mesh position={[0, -0.25, 0]} receiveShadow>
        <boxGeometry args={[80, 0.5, 80]} />
        <Concrete />
      </mesh>
      {[-1, 1].map((side) => (
        <mesh key={side} position={[side * (LENGTH / 2 + 0.5), 0.9, 0]} castShadow receiveShadow>
          <boxGeometry args={[1, 1.8, 1.8]} />
          <Paint colour={paint.hullBlue} />
        </mesh>
      ))}
      <Pipe from={start} length={laid * scale} />
      {length > 0 && (
        <Lowered key={`${shown === null ? 'try' : 'shown'} ${now}`} calm={calm} wait={shown === null ? 0 : 1}>
          <Pipe from={start + laid * scale} length={length} colour={shown === null ? paint.hullRed : paint.hullBlue} />
        </Lowered>
      )}
      <Sign text={`${gap} m`} height={0.7} position={[0, 2.5, 0]} />
      <Sign text={`${laid} m`} position={[start + (laid * scale) / 2, 1.7, 0.4]} />
    </Stage>
  );
}
