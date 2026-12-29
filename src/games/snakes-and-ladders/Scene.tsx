import { useFrame, useThree } from '@react-three/fiber';
import type { ThreeEvent } from '@react-three/fiber';
import { useCallback, useEffect, useMemo, useRef } from 'react';
import { CanvasTexture, Vector3 } from 'three';
import type { Group, MeshBasicMaterial } from 'three';
import { FitCamera, Hills, Model, Quay, Stage, StillShadows, Water } from '../../three';
import type { Point } from '../../three';
import { useReducedMotion } from '../../ui';
import { boardPicture, boardTop, crawler, FOOT, links, middleOf, QUAY_TOP, ship, tall, trail } from './models';
import { placeAt, seconds } from './motion';
import { WIDE } from './rules';
import type { Board, Link, Way } from './rules';
import type { Player } from './words';
import styles from './Play.module.css';

/** The picture looks away from the evening sun, so that it shines on the side of the ship. */
const FACES = -84;
const COLOURS = ['#f0b41c', '#2f7fd0'] as const;

export interface Move {
  id: number;
  who: Player;
  way: Way;
  link: Link | undefined;
}

interface Props {
  board: Board;
  at: readonly [number, number];
  /** Whose turn it is. */
  who: Player;
  /** The move that is being made, if any. */
  move: Move | null;
  /** The way as it was counted, shown after a miss. */
  shown: Way | null;
  /** A square that is pressed once and not yet chosen. */
  marked: number | null;
  /** `small` when the squares are smaller than a finger, so that it is easy to hit the wrong one. */
  onSquare: (square: number, small: boolean) => void;
  label: string;
}

/** Pixels a finger needs. */
const FINGER = 44;

let ringPicture: CanvasTexture | null = null;
function ring(): CanvasTexture {
  if (ringPicture) return ringPicture;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const context = canvas.getContext('2d')!;
  context.strokeStyle = '#ffffff';
  context.lineWidth = 11;
  context.beginPath();
  context.roundRect(10, 10, 108, 108, 26);
  context.stroke();
  ringPicture = new CanvasTexture(canvas);
  return ringPicture;
}

function Crawler({ board, square, player, active, move }: { board: Board; square: number; player: Player; active: boolean; move: Move | null }) {
  const calm = useReducedMotion();
  const invalidate = useThree((state) => state.invalidate);
  const whole = useRef<Group>(null);
  const light = useRef<MeshBasicMaterial>(null);
  const since = useRef(0);
  const make = useCallback(() => crawler(COLOURS[player]), [player]);
  const mine = move?.who === player ? move : null;
  const id = mine?.id;
  useEffect(() => {
    since.current = 0;
    invalidate();
  }, [id, square, active, invalidate]);
  const big = board.size === 20 ? 1.1 : 0.88;
  // Yellow stands low to the left and blue beside it, so that both fit in one square.
  const beside: Point = [player === 0 ? -0.2 : 0.2, board.size === 20 ? (player === 0 ? -0.6 : -0.05) : -0.24, 0.29];
  useFrame(({ clock }, delta) => {
    let [x, y] = middleOf(board.size, square);
    if (mine && !calm) {
      since.current += Math.min(delta, 0.1);
      [x, y] = placeAt(board, mine.way, mine.link, since.current);
      if (since.current < seconds(mine.way, mine.link)) invalidate();
    }
    whole.current!.position.set(x + beside[0], y + beside[1], beside[2]);
    if (light.current) light.current.opacity = calm ? 0.9 : 0.6 + 0.35 * Math.sin(clock.elapsedTime * 4);
  });
  return (
    <group ref={whole} scale={big}>
      <Model make={make} />
      {active && (
        <mesh position-z={0.33}>
          <planeGeometry args={[0.72, 0.72]} />
          <meshBasicMaterial ref={light} map={ring()} transparent color={player === 0 ? '#ff8a00' : '#1d6cff'} depthWrite={false} />
        </mesh>
      )}
    </group>
  );
}

function World({ board, at, who, move, shown, marked, onSquare }: Omit<Props, 'label'>) {
  const { size } = board;
  const makeShip = useCallback(() => ship(size), [size]);
  const makeLinks = useCallback(() => links(size, board.links), [size, board]);
  const [squares, numbers] = useMemo(() => [boardPicture(size, 'squares'), boardPicture(size, 'numbers')], [size]);
  useEffect(() => () => {
    squares.dispose();
    numbers.dispose();
  }, [squares, numbers]);
  const makeTrail = useCallback(() => trail((shown?.stops ?? []).map((square): Point => {
    const [x, y] = middleOf(size, square);
    return [x, y - (size === 20 ? 0.25 : 0.1), 0.42];
  })), [shown, size]);
  const high = boardTop(size) - FOOT;
  const middle = FOOT + high / 2;

  const width = useThree((state) => state.size.width);
  const press = (event: ThreeEvent<MouseEvent>) => {
    if (!event.uv) return;
    const { matrixWorld } = event.object;
    const [left, right] = [-WIDE / 2, WIDE / 2].map((x) => new Vector3(x, 0, 0).applyMatrix4(matrixWorld).project(event.camera).x) as [number, number];
    const square = (((right - left) / 2) * width) / WIDE;
    const [column, row] = [Math.floor(event.uv.x * WIDE), Math.floor(event.uv.y * (size / WIDE))];
    onSquare(Math.min(size, row * WIDE + column + 1), square < FINGER);
  };
  const spot = marked !== null && marked >= 1 && marked <= size ? middleOf(size, marked) : null;
  const [low, top] = [QUAY_TOP - 0.1, boardTop(size) + (size === 20 ? 1.5 : 0.25)];
  return (
    <>
      <FitCamera size={[0.4, top - low, WIDE + 0.5]} center={[0, (top + low) / 2, 0]} around={FACES + 2} above={size === 20 ? 5 : 3} margin={1.01} />
      <StillShadows version={`${at.join()} ${move?.id}`} moving={move !== null} />
      <Hills />
      <Water />
      <group rotation-y={(FACES * Math.PI) / 180}>
        <Quay x={[-30, 30]} z={[0.9, 26]} top={QUAY_TOP} />
        <Model make={makeShip} />
        <mesh position={[0, middle, 0.012]} receiveShadow onClick={press}>
          <planeGeometry args={[WIDE, high]} />
          <meshStandardMaterial map={squares} roughness={0.55} />
        </mesh>
        <Model make={makeLinks} />
        <mesh position={[0, middle, 0.27]}>
          <planeGeometry args={[WIDE, high]} />
          <meshStandardMaterial map={numbers} roughness={0.7} transparent depthWrite={false} />
        </mesh>
        {spot && (
          <mesh position={[spot[0], spot[1], 0.45]}>
            <planeGeometry args={[1.12, 1.12]} />
            <meshBasicMaterial map={ring()} transparent color="#0f4d63" depthWrite={false} />
          </mesh>
        )}
        {shown && <Model make={makeTrail} castShadow={false} />}
        {([0, 1] as const).map((player) => (
          <Crawler key={player} board={board} square={at[player]} player={player} active={who === player && !move} move={move} />
        ))}
      </group>
    </>
  );
}

/** The board as text, for devices without 3D. */
function Map({ board, at, shown }: Pick<Props, 'board' | 'at' | 'shown'>) {
  const rows = Array.from({ length: board.size / WIDE }, (_, i) => board.size / WIDE - 1 - i);
  return (
    <div className={styles.map}>
      {rows.flatMap((row) => Array.from({ length: WIDE }, (_, column) => {
        const square = row * WIDE + column + 1;
        const link = board.links.find(({ from }) => from === square);
        return (
          <span key={square} data-shown={shown?.stops.includes(square)} data-yellow={at[0] === square} data-blue={at[1] === square}>
            {square}{link && <small>{link.to > square ? '↑' : '↓'}{link.to}</small>}
          </span>
        );
      }))}
    </div>
  );
}

export function Scene(props: Props) {
  const { label, ...rest } = props;
  const calm = useReducedMotion();
  return (
    <Stage label={label} still={calm} shadowReach={tall(rest.board.size) === 2 ? 9 : 11} fallback={<Map {...rest} />}>
      <World {...rest} />
    </Stage>
  );
}
