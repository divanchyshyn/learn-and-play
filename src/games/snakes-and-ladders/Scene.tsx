import { useFrame, useThree } from '@react-three/fiber';
import type { ThreeEvent } from '@react-three/fiber';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CanvasTexture } from 'three';
import type { Group, MeshBasicMaterial } from 'three';
import { FitCamera, Glow, Hills, Model, Quay, Stage, StillShadows, Water } from '../../three';
import type { Point } from '../../three';
import { useReducedMotion } from '../../ui';
import { barrier, bigDisplay, boardPicture, boardTop, crawler, displays, flag, FOOT, lampsAt, lampSpot, links, middleOf, QUAY_TOP, ship, strip, tall } from './models';
import { drives, placeAt, reached, REVS, seconds } from './motion';
import type { Drive } from './motion';
import { hasNumber, WIDE } from './rules';
import type { Board, Way } from './rules';
import type { Player } from './words';
import styles from './Play.module.css';

/** The picture looks away from the evening sun, so that it shines on the side of the ship. */
const FACES = -84;
const COLOURS = ['#f0b41c', '#2f7fd0'] as const;

export interface Move extends Drive {
  id: number;
  who: Player;
}

interface Props {
  board: Board;
  at: readonly [number, number];
  /** Whose turn it is. */
  who: Player;
  /** The move that is being made, or the last one until the next turn. */
  move: Move | null;
  /** Grows when an engine revs without getting anywhere. */
  revs: number;
  flag: number | null;
  /** The part of the way that the help shows. */
  help: { way: Way; known: number } | null;
  /** The foot of a ladder that is locked. */
  locked: number | null;
  /** The flag can be placed. */
  open: boolean;
  onSquare: (square: number) => void;
  label: string;
}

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

interface Driver {
  board: Board;
  square: number;
  player: Player;
  active: boolean;
  move: Move | null;
  revs: number;
  onRest: (id: number) => void;
}

function Crawler({ board, square, player, active, move, revs, onRest }: Driver) {
  const calm = useReducedMotion();
  const invalidate = useThree((state) => state.invalidate);
  const whole = useRef<Group>(null);
  const light = useRef<MeshBasicMaterial>(null);
  const since = useRef(0);
  const revving = useRef(REVS);
  const told = useRef(0);
  const make = useCallback(() => crawler(COLOURS[player]), [player]);
  const mine = move?.who === player ? move : null;
  const id = mine?.id;
  useEffect(() => {
    since.current = 0;
    invalidate();
  }, [id, square, active, invalidate]);
  useEffect(() => {
    if (revs > 0 && active) revving.current = 0;
  // eslint-disable-next-line react-hooks/exhaustive-deps -- only a new miss makes it rev
  }, [revs]);
  const big = board.size === 20 ? 1.1 : 0.88;
  // Yellow stands low to the left and blue beside it, so that both fit in one square.
  const beside: Point = [player === 0 ? -0.2 : 0.2, board.size === 20 ? (player === 0 ? -0.6 : -0.05) : -0.24, 0.29];
  useFrame(({ clock }, delta) => {
    let [x, y] = middleOf(board.size, mine && calm ? (mine.link?.to ?? mine.way.end) : square);
    if (mine && !calm) {
      since.current += Math.min(delta, 0.1);
      [x, y] = placeAt(board, mine, since.current);
    }
    if (mine && told.current !== mine.id && (calm || since.current > seconds(mine))) {
      told.current = mine.id;
      onRest(mine.id);
    }
    let shakes = 0;
    if (revving.current < REVS && !calm) {
      // The tracks grip and let go again: it jerks forwards and sinks back.
      revving.current += Math.min(delta, 0.1);
      const t = Math.min(1, revving.current / REVS);
      y += Math.abs(Math.sin(t * Math.PI * 3)) * 0.07 * (1 - t);
      shakes = Math.sin(t * 70) * 0.05 * (1 - t);
    }
    whole.current!.position.set(x + beside[0], y + beside[1], beside[2]);
    whole.current!.rotation.z = shakes;
    if (light.current) light.current.opacity = calm ? 0.9 : 0.6 + 0.35 * Math.sin(clock.elapsedTime * 4);
  });
  return (
    <group ref={whole} scale={big}>
      <Model make={make} />
      {active && !mine && (
        <mesh position-z={0.33}>
          <planeGeometry args={[0.72, 0.72]} />
          <meshBasicMaterial ref={light} map={ring()} transparent color={player === 0 ? '#ff8a00' : '#1d6cff'} depthWrite={false} />
        </mesh>
      )}
    </group>
  );
}

/** Numbers that light up: where the vehicle stands, what the help has counted, and every square it drives over. */
function Lit({ board, picture, squares, move }: { board: Board; picture: CanvasTexture; squares: readonly number[]; move: Move | null }) {
  const calm = useReducedMotion();
  const { size } = board;
  const wanted = squares.join();
  const geometry = useMemo(() => displays(size, wanted.split(',').map(Number)), [size, wanted]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  const since = useRef(0);
  const id = move?.id;
  useEffect(() => {
    since.current = 0;
  }, [id]);
  useFrame((_, delta) => {
    since.current += Math.min(delta, 0.1);
    geometry.setDrawRange(0, move && !calm ? reached(move, since.current) * 6 : Infinity);
  });
  return (
    // Over the painted numbers, which are see-through as well.
    <mesh geometry={geometry} position-z={0.285} renderOrder={1}>
      <meshBasicMaterial map={picture} transparent depthWrite={false} toneMapped={false} />
    </mesh>
  );
}

/** The number under the finger, large and above it, on a board where the square has a number. */
function Held({ board, picture, square }: { board: Board; picture: CanvasTexture; square: number }) {
  const { size } = board;
  const geometry = useMemo(() => bigDisplay(size, square), [size, square]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  const [x, y] = middleOf(size, square);
  const above = y + 0.5 * tall(size) + 1.5;
  const top = boardTop(size) + 0.2;
  // With no room above the finger it is held beside it.
  const beside = above > top ? (x > 0 ? -2 : 2) : 0;
  return (
    <mesh geometry={geometry} renderOrder={2} scale={1.15} position={[Math.min(4, Math.max(-4, x + beside)), Math.min(above, top), 0.9]}>
      <meshBasicMaterial map={picture} transparent toneMapped={false} />
    </mesh>
  );
}

/** What shines by itself: the strip of the help, and the lamps of the ladders. */
function Shining({ make }: { make: () => ReturnType<typeof strip> }) {
  const geometry = useMemo(() => make(), [make]);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return <mesh geometry={geometry}><meshBasicMaterial vertexColors toneMapped={false} /></mesh>;
}

/** True after the vehicle has come to a ladder that is locked. */
function useLocked(move: Move | null, locked: number | null): number | null {
  const [seen, setSeen] = useState(0);
  const calm = useReducedMotion();
  const id = move?.id;
  useEffect(() => {
    if (!move || locked === null) return;
    const timer = setTimeout(() => setSeen(move.id), calm ? 0 : drives(move) * 600);
    return () => clearTimeout(timer);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- one timer for each move
  }, [id, locked, calm]);
  return locked !== null && seen === id ? locked : null;
}

function World({ board, at, who, move, revs, flag: flagOn, help, locked, open, onSquare }: Omit<Props, 'label'>) {
  const { size, links: all, shows } = board;
  const makeShip = useCallback(() => ship(size), [size]);
  const makeLinks = useCallback(() => links(size, all), [size, all]);
  const [squares, numbers, displayed] = useMemo(() => (['squares', 'numbers', 'lit'] as const).map((what) => boardPicture({ size, shows }, what)) as [CanvasTexture, CanvasTexture, CanvasTexture], [size, shows]);
  useEffect(() => () => {
    squares.dispose();
    numbers.dispose();
    displayed.dispose();
  }, [squares, numbers, displayed]);
  const high = boardTop(size) - FOOT;
  const middle = FOOT + high / 2;

  /** The last move that has come to rest. Told by the picture itself, so that the shadow is right on a slow device too. */
  const [rested, setRested] = useState(0);
  const driving = move !== null && rested !== move.id;
  const shut = useLocked(move, locked);
  const makeLamps = useCallback(() => lampsAt(size, all, shut), [size, all, shut]);
  const makeBarrier = useCallback(() => barrier(size, shut ?? 1), [size, shut]);
  const makeFlag = useCallback(() => flag(size, COLOURS[who]), [size, who]);
  const makeStrip = useCallback(() => strip(size, help!.way, help!.known), [size, help]);
  const glow = useMemo(() => {
    const [x, y] = lampSpot(size, shut ?? 1);
    return [{ at: [x, y, 0.4] as Point, colour: '#ff3a1c' }];
  }, [size, shut]);

  const [held, setHeld] = useState(false);
  useEffect(() => {
    if (!held) return;
    const release = () => setHeld(false);
    for (const end of ['pointerup', 'pointercancel', 'blur']) window.addEventListener(end, release);
    return () => {
      for (const end of ['pointerup', 'pointercancel', 'blur']) window.removeEventListener(end, release);
    };
  }, [held]);
  const point = ({ uv }: ThreeEvent<PointerEvent>) => {
    if (!uv) return;
    const [column, row] = [Math.min(WIDE - 1, Math.floor(uv.x * WIDE)), Math.min(size / WIDE - 1, Math.floor(uv.y * (size / WIDE)))];
    onSquare(row * WIDE + column + 1);
  };

  const spot = flagOn === null ? null : middleOf(size, flagOn);
  const lit = move ? move.way.stops : help ? help.way.stops.slice(0, help.known + 1) : [at[who]];
  const [low, top] = [QUAY_TOP - 0.1, boardTop(size) + (size === 20 ? 1.5 : 0.25)];
  return (
    <>
      <FitCamera size={[0.4, top - low, WIDE + 0.5]} center={[0, (top + low) / 2, 0]} around={FACES + 2} above={size === 20 ? 5 : 3} margin={1.01} />
      <StillShadows version={`${at.join()} ${move?.id} ${flagOn} ${shut}`} moving={driving} />
      <Hills />
      <Water />
      <group rotation-y={(FACES * Math.PI) / 180}>
        <Quay x={[-30, 30]} z={[0.9, 26]} top={QUAY_TOP} />
        <Model make={makeShip} />
        <mesh
          position={[0, middle, 0.012]}
          receiveShadow
          onPointerDown={(event) => {
            if (!open) return;
            setHeld(true);
            point(event);
          }}
          onPointerMove={(event) => held && open && point(event)}
        >
          <planeGeometry args={[WIDE, high]} />
          <meshStandardMaterial map={squares} roughness={0.55} />
        </mesh>
        <Model make={makeLinks} />
        <mesh position={[0, middle, 0.27]}>
          <planeGeometry args={[WIDE, high]} />
          <meshStandardMaterial map={numbers} roughness={0.7} transparent depthWrite={false} />
        </mesh>
        <Shining make={makeLamps} />
        <Lit board={board} picture={displayed} squares={lit} move={move} />
        {help && !move && <Shining make={makeStrip} />}
        {shut !== null && <><Model make={makeBarrier} /><Glow lamps={glow} size={1.4} /></>}
        {spot && <Model make={makeFlag} position={[spot[0], spot[1], 0]} />}
        {held && flagOn !== null && hasNumber(board, flagOn) && <Held board={board} picture={displayed} square={flagOn} />}
        {([0, 1] as const).map((player) => (
          <Crawler key={player} board={board} square={at[player]} player={player} active={who === player} move={move} revs={revs} onRest={setRested} />
        ))}
      </group>
    </>
  );
}

/** The board as text, for devices without 3D. */
function Map({ board, at, who, move, flag: flagOn, help, locked, open, onSquare }: Omit<Props, 'label'>) {
  const rows = Array.from({ length: board.size / WIDE }, (_, i) => board.size / WIDE - 1 - i);
  const stands = at.map((square, player) => (move?.who === player ? move.link?.to ?? move.way.end : square));
  const lit = new Set(move ? move.way.stops : help ? help.way.stops.slice(0, help.known + 1) : [at[who]]);
  return (
    <div className={styles.map} data-open={open} onPointerDown={(event) => {
      const { square } = (event.target as Element).closest<HTMLElement>('[data-square]')?.dataset ?? {};
      if (open && square) onSquare(Number(square));
    }}>
      {rows.flatMap((row) => Array.from({ length: WIDE }, (_, column) => {
        const square = row * WIDE + column + 1;
        const link = board.links.find(({ from }) => from === square);
        return (
          <span key={square} data-square={square} data-yellow={stands[0] === square} data-blue={stands[1] === square} data-lit={lit.has(square)} data-flag={flagOn === square}>
            {hasNumber(board, square) || lit.has(square) ? square : '·'}{link && <small data-locked={locked === square}>{link.to > square ? '↑' : '↓'}{link.to}</small>}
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
