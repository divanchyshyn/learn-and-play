import { useFrame, useThree } from '@react-three/fiber';
import { useCallback, useEffect, useMemo, useRef } from 'react';
import type { Group } from 'three';
import { CastConcrete, FitCamera, Floodlight, Glow, Model, Shade, Sign, Stage, StillShadows } from '../../three';
import type { Lamp } from '../../three';
import { useReducedMotion } from '../../ui';
import { digits, door, DOOR, DRUM, drum, frame, lampAt, PANEL, rims, room, wall, WALL_LAMP, wheel } from './models';
import { LETTERS } from './words';

/** The ground is this high, as on the quay: lower concrete is drawn wet and overgrown. */
const TOP = 2;
/** Turned towards the evening sun. */
const FACES = -78;
const GREEN = '#7dffa0';
const WALL: Lamp[] = [{ at: [WALL_LAMP[0], WALL_LAMP[1], WALL_LAMP[2] + 0.12], colour: '#ffc98a' }];

interface Props {
  code: readonly number[];
  /** Which lamps shine, or null before a try. */
  met: readonly boolean[] | null;
  lamps: number;
  open: boolean;
  onTurn: (dial: number) => void;
  label: string;
}

function Drums({ code, onTurn }: Pick<Props, 'code' | 'onTurn'>) {
  const invalidate = useThree((state) => state.invalidate);
  const calm = useReducedMotion();
  const group = useRef<Group>(null);
  const { geometry, picture } = useMemo(() => ({ geometry: drum(), picture: digits(invalidate) }), [invalidate]);
  useEffect(() => () => {
    geometry.dispose();
    picture.dispose();
  }, [geometry, picture]);
  useEffect(() => invalidate(), [code, invalidate]);
  useFrame((_, delta) => {
    group.current!.children.forEach((child, i) => {
      const goal = -(code[i]! / 10) * Math.PI * 2;
      const now = child.rotation.x;
      // The short way round, so that 9 to 0 is one click.
      const left = Math.atan2(Math.sin(goal - now), Math.cos(goal - now));
      if (Math.abs(left) < 0.002) return;
      child.rotation.x = calm ? goal : now + left * Math.min(1, delta * 14);
      invalidate();
    });
  });
  return (
    <group ref={group} position={[PANEL.x, PANEL.y, 0.02]}>
      {code.map((_, i) => (
        <mesh
          key={i}
          geometry={geometry}
          position={[(i - (code.length - 1) / 2) * DRUM.apart, 0, 0]}
          receiveShadow
          onClick={(event) => {
            event.stopPropagation();
            onTurn(i);
          }}
        >
          <meshStandardMaterial map={picture} roughness={0.45} metalness={0.2} />
          <Model make={rims} castShadow={false} />
        </mesh>
      ))}
    </group>
  );
}

function Door({ open }: { open: boolean }) {
  const hinge = useRef<Group>(null);
  const handle = useRef<Group>(null);
  const time = useRef(open ? 2.4 : 0);
  const calm = useReducedMotion();
  const invalidate = useThree((state) => state.invalidate);
  useEffect(() => invalidate(), [open, invalidate]);
  useFrame((_, delta) => {
    if (!open) time.current = 0;
    else if (time.current < 2.4) {
      time.current = calm ? 2.4 : Math.min(2.4, time.current + Math.min(delta, 0.1));
      invalidate();
    }
    const ease = (t: number) => t * t * (3 - 2 * t);
    handle.current!.rotation.z = -ease(Math.min(1, time.current / 0.8)) * Math.PI * 1.2;
    hinge.current!.rotation.y = ease(Math.max(0, (time.current - 0.7) / 1.7)) * 1.95;
  });
  return (
    <group ref={hinge} position={[DOOR.x + DOOR.radius + 0.24, DOOR.y, 0.3]}>
      <Model make={door} />
      <group ref={handle} position={[-(DOOR.radius + 0.24), 0, -0.2]}><Model make={wheel} /></group>
    </group>
  );
}

function World({ code, met, lamps, open, onTurn }: Omit<Props, 'label'>) {
  const dials = code.length;
  const makeFrame = useCallback(() => frame(dials, lamps), [dials, lamps]);
  const concrete = useMemo(() => wall(), []);
  useEffect(() => () => concrete.dispose(), [concrete]);
  const places = useMemo(() => Array.from({ length: lamps }, (_, i) => lampAt(i, lamps)), [lamps]);
  const shining = useMemo((): Lamp[] => places.filter((_, i) => met?.[i]).map((at) => ({ at: [at[0], at[1], at[2] + 0.05], colour: GREEN })), [places, met]);
  return (
    <>
      {/* The wall runs almost along z, so its width is the depth of the box. */}
      <FitCamera size={[0.6, 3.5, 5.7]} center={[0, TOP + 1.85, 0]} around={FACES + 7} above={4} margin={1.03} />
      <StillShadows version={`${code.join()} ${open} ${dials}`} moving={open} />
      <group position={[0, TOP, 0]} rotation-y={(FACES * Math.PI) / 180}>
        {/* A cool grey: the low sun makes the usual one look like wood. */}
        <mesh geometry={concrete} castShadow receiveShadow><CastConcrete colour="#77879a" /></mesh>
        <mesh position={[0, -0.5, 9]} receiveShadow>
          <boxGeometry args={[40, 1, 20]} />
          <CastConcrete />
        </mesh>
        <Shade position={[0, 0.02, 0.5]} size={[14, 1.6]} strength={0.5} />
        <Model make={room} />
        <Floodlight at={[DOOR.x, 3.2, -0.9]} to={[DOOR.x, 1.2, -3.2]} strength={open ? 130 : 0} angle={1.1} />
        <Model make={makeFrame} />
        <mesh position={[...WALL_LAMP]} scale={[1.45, 1, 0.55]}>
          <sphereGeometry args={[0.13, 20, 12]} />
          <meshStandardMaterial color="#fff0cf" emissive="#ffcf8a" emissiveIntensity={1.1} roughness={0.3} />
        </mesh>
        <Glow lamps={WALL} size={1.1} />
        <Door open={open} />
        <Drums code={code} onTurn={onTurn} />
        {code.map((_, i) => (
          <Sign key={i} text={LETTERS[i]!} height={0.26} colour="#e4e3da" background="#2b4a45" position={[PANEL.x + (i - (dials - 1) / 2) * DRUM.apart, PANEL.y + 0.74, 0.13]} />
        ))}
        {places.map((at, i) => (
          <mesh key={i} position={[...at]} scale={[1, 1, 0.6]}>
            <sphereGeometry args={[0.085, 20, 12]} />
            <meshStandardMaterial color={met?.[i] ? GREEN : '#2a2f2c'} emissive={met?.[i] ? GREEN : '#000000'} emissiveIntensity={1.4} roughness={0.25} />
          </mesh>
        ))}
        {shining.length > 0 && <Glow key={shining.length} lamps={shining} size={0.55} />}
      </group>
    </>
  );
}

export function Scene(props: Props) {
  const { label, code } = props;
  return (
    <Stage label={label} still shadowReach={9} fallback={<p>{code.join(' ')}</p>}>
      <World {...props} />
    </Stage>
  );
}
