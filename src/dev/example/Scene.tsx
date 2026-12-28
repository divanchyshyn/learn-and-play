import { Concrete, FitCamera, Paint, paint, Sign, Stage, Steel } from '../../three';

/** The whole gap is always this long in the scene, however many metres it stands for. */
const LENGTH = 10;

interface Props {
  gap: number;
  laid: number;
  /** The piece that was put in, or null before that. */
  piece: number | null;
}

function Pipe({ from, length, colour }: { from: number; length: number; colour?: string }) {
  return (
    <mesh position={[from + length / 2, 1, 0]} rotation-z={Math.PI / 2} castShadow receiveShadow>
      <cylinderGeometry args={[0.32, 0.32, Math.max(0.01, length - 0.04), 48]} />
      {colour ? <Paint colour={colour} /> : <Steel />}
    </mesh>
  );
}

export function Scene({ gap, laid, piece }: Props) {
  const scale = LENGTH / gap;
  const start = -LENGTH / 2;
  // A piece that is far too long stops at the edge of the picture.
  const length = piece === null ? 0 : Math.min(piece * scale, LENGTH);
  return (
    <Stage
      still
      label={`Et rør på ${laid} meter i en åpning på ${gap} meter`}
      fallback={<p>{laid} m + {piece ?? '?'} m av {gap} m</p>}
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
      {length > 0 && <Pipe from={start + laid * scale} length={length} colour={paint.hullRed} />}
      <Sign text={`${gap} m`} height={0.7} position={[0, 2.5, 0]} />
      <Sign text={`${laid} m`} position={[start + (laid * scale) / 2, 1.7, 0.4]} />
    </Stage>
  );
}
