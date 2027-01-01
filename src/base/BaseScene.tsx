import { useThree } from '@react-three/fiber';
import type { ThreeEvent } from '@react-three/fiber';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLanguage, useWords } from '../language/useLanguage';
import { PassingBy, Porpoises } from '../driving/AfloatScene';
import { AdditiveBlending, BufferAttribute, RingGeometry } from 'three';
import type { BufferGeometry } from 'three';
import { WORDS as SHIFT } from '../shift/words';
import { Crane, CRANE_AT, FitCamera, Glow, Harbour, Model, moored, QUAY, Sign, Stage, StillShadows } from '../three';
import type { Weather } from '../three';
import type { Extra } from '../three/surface';
import type { Lamp } from '../three/harbour/Lamps';
import { UNMIRRORED } from '../three/layers';
import { useReducedMotion } from '../ui';
import { Afloat, Building } from '../vehicles/HarbourScene';
import type { InBuild, InHarbour } from '../vehicles/inHarbour';
import { InPose, useVehicle, WithVehicles } from '../vehicles/VehicleScene';
import { buildPlaces, LIT_SIGN, placesFor, SHUT_COLOURS, SHUT_SIGN, SIGN, SIGN_COLOURS, SIGN_TURN } from './places';
import { WORDS } from './words';

export interface BaseActivity {
  slug: string;
  title: string;
  /** During a shift: one of those to choose from, or closed. Otherwise every place is as usual. */
  state?: 'lit' | 'closed';
}

interface Props {
  activities: readonly BaseActivity[];
  /** The one its link points at right now. */
  pointed?: string | null;
  onOpen: (slug: string) => void;
  /** A finished vehicle that can be taken out was pressed. */
  onTrip: (slug: string) => void;
  /** The vehicle on the slip, if one is left to build. */
  building: InBuild | null;
  afloat: readonly InHarbour[];
  weather?: Weather;
  /** The weather to begin with, if it changes now. */
  from?: Weather;
}

/**
 * Lets a finger or the mouse pull the picture sideways, so many metres to each side. A phone does not show the whole harbour
 * at once. `home` is where the picture begins.
 */
function usePull(limit: number, home: number): number {
  const canvas = useThree((state) => state.gl.domElement);
  const width = useThree((state) => state.size.width);
  const [pull, setPull] = useState(0);
  const now = useRef(0);
  useEffect(() => {
    let from: { x: number; shift: number } | null = null;
    const down = (event: PointerEvent) => {
      from = { x: event.clientX, shift: now.current };
    };
    const move = (event: PointerEvent) => {
      if (!from) return;
      const pulled = from.shift - ((event.clientX - from.x) / width) * 34;
      now.current = Math.max(-limit - home, Math.min(limit - home, pulled));
      setPull(Math.round(now.current * 4) / 4);
    };
    const up = () => {
      from = null;
    };
    canvas.style.touchAction = 'none';
    canvas.addEventListener('pointerdown', down);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    return () => {
      canvas.removeEventListener('pointerdown', down);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
    };
  }, [canvas, width, limit, home]);
  return Math.max(-limit, Math.min(limit, home + pull));
}

const AROUND = -32;
const right = [Math.cos((AROUND * Math.PI) / 180), -Math.sin((AROUND * Math.PI) / 180)] as const;

/**
 * Where the picture begins, and how many metres it shows. An upright screen has the places to choose from in the middle, and
 * both in sight if there is room. A wide one shows nearly everything, and only moves for what stands furthest to the right.
 */
function wayTo(slugs: readonly string[], upright: boolean, [x, z]: readonly [number, number]): { home: number; wide: number } {
  if (slugs.length === 0) return { home: 0, wide: upright ? 21 : 42 };
  const along = placesFor(slugs).map(({ at, sign }) => (at[0] + sign[0] - x) * right[0] + (at[2] + sign[2] - z) * right[1]);
  const [least, most] = [Math.min(...along), Math.max(...along)];
  if (!upright) return { home: Math.max(0, Math.min(8, most - 15)), wide: 42 };
  // The ones to the right stand nearer, and so further out in the picture than they are.
  return { home: (least + most) / 2 + 2, wide: Math.max(21, Math.min(36, most - least + 13)) };
}

function View({ lit }: { lit: readonly string[] }) {
  const upright = useThree((state) => state.size.width < state.size.height * 1.1);
  const [x, z] = upright ? [-1, -3] : [1, -4];
  const { home, wide } = wayTo(lit, upright, [x, z]);
  const shift = usePull(upright ? 20 : 12, home);
  return (
    <FitCamera
      size={upright ? [wide, 10, 24] : [wide, 8, 34]}
      center={[x + right[0] * shift, upright ? 10.5 : 8.6, z + right[1] * shift]}
      around={AROUND}
      above={upright ? 10.5 : 10}
      margin={1}
    />
  );
}

function useHand(): (over: boolean) => void {
  useEffect(() => () => {
    document.body.style.cursor = '';
  }, []);
  return (over) => {
    document.body.style.cursor = over ? 'pointer' : '';
  };
}

/** Something at its berth that can be pressed. The box is a little larger than it is, for a finger. */
function Waiting({ entry, onTrip }: { entry: InHarbour; onTrip: (slug: string) => void }) {
  const { size: [long, high, wide], waterline } = useVehicle(entry.vehicle);
  const hand = useHand();
  return (
    <InPose {...moored(entry.berth, waterline)}>
      <mesh
        position={[0, high / 2, 0]}
        onClick={(event) => {
          event.stopPropagation();
          // A pull that ends here is not a press.
          if (event.delta < 8) onTrip(entry.vehicle.slug);
        }}
        onPointerOver={() => hand(true)}
        onPointerOut={() => hand(false)}
      >
        <boxGeometry args={[long + 2, high + 2, wide + 3]} />
        <meshBasicMaterial colorWrite={false} depthWrite={false} />
      </mesh>
    </InPose>
  );
}

/** What stands in the light of its own lamps. */
const LAMPLIGHT: Extra = {
  key: 'lamplight',
  apply: (shader) => {
    shader.fragmentShader = shader.fragmentShader
      // Somebody has cleared the snow here.
      .replace('float lies = uSnow', 'float lies = 0.0 * uSnow')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vec3(1.0, 0.74, 0.44) * (0.3 + 0.35 * max(vFacing.y, 0.0) + 0.25 * max(vFacing.z, 0.0));');
  },
};

/** The light under a lamp, strongest in the middle. */
function pool(): BufferGeometry {
  const geometry = new RingGeometry(0.01, 6.5, 36, 8).rotateX(-Math.PI / 2);
  const { position } = geometry.attributes;
  const colours = new Float32Array(position!.count * 3);
  for (let i = 0; i < position!.count; i += 1) {
    const light = Math.max(0, 1 - Math.hypot(position!.getX(i), position!.getZ(i)) / 6.5) ** 2;
    colours.set([0.62 * light, 0.38 * light, 0.17 * light], i * 3);
  }
  return geometry.setAttribute('color', new BufferAttribute(colours, 3));
}

/** The light that the lamps throw on the ground. Real lights would cost in every point of the picture. */
function Pools({ lamps }: { lamps: readonly Lamp[] }) {
  const geometry = useMemo(() => pool(), []);
  useEffect(() => () => geometry.dispose(), [geometry]);
  return lamps.map(({ at: [x, , z] }) => (
    <mesh key={`${x} ${z}`} geometry={geometry} position={[x, QUAY + 0.05, z]} layers={UNMIRRORED}>
      <meshBasicMaterial vertexColors transparent blending={AdditiveBlending} depthWrite={false} fog={false} />
    </mesh>
  ));
}

function Places({ activities, pointed, onOpen }: Pick<Props, 'activities' | 'pointed' | 'onOpen'>) {
  const [hovered, setHovered] = useState<string | null>(null);
  const { closed } = useWords(SHIFT);
  const key = activities.map(({ slug, state }) => `${slug}:${state ?? ''}`).join(' ');
  const { places, lamps } = useMemo(() => {
    const states = key.split(' ').map((one) => one.split(':') as [string, string]);
    const all = placesFor(states.map(([slug]) => slug)).map((place, i) => ({ ...place, lit: states[i]![1] === 'lit' }));
    return {
      places: all,
      lamps: all.filter(({ lit }) => lit).map(({ at, sign }): Lamp => ({ at: [at[0] + sign[0], at[1] + sign[1] + LIT_SIGN.middle + 1.6, at[2] + sign[2]], colour: '#ffcf8c' })),
    };
  }, [key]);
  const make = useCallback(() => buildPlaces(places.filter(({ lit }) => !lit)), [places]);
  const makeLit = useCallback(() => buildPlaces(places.filter(({ lit }) => lit)), [places]);
  useEffect(() => {
    document.body.style.cursor = hovered ? 'pointer' : '';
    return () => {
      document.body.style.cursor = '';
    };
  }, [hovered]);

  return (
    <>
      <Model make={make} />
      {lamps.length > 0 && <Model make={makeLit} extra={LAMPLIGHT} />}
      {lamps.length > 0 && <Glow key={key} lamps={lamps} size={6} />}
      {lamps.length > 0 && <Pools lamps={lamps} />}
      {places.map(({ slug, at, sign, press }, i) => {
        const marked = slug === hovered || slug === pointed;
        const { state, title } = activities[i]!;
        const size = state === 'lit' ? LIT_SIGN : state === 'closed' ? SHUT_SIGN : SIGN;
        const colours = state === 'closed' ? SHUT_COLOURS : SIGN_COLOURS;
        const events = {
          onClick: (event: ThreeEvent<MouseEvent>) => {
            event.stopPropagation();
            // A pull that ends here is not a press.
            if (event.delta < 8) onOpen(slug);
          },
          onPointerOver: (event: ThreeEvent<PointerEvent>) => {
            event.stopPropagation();
            setHovered(slug);
          },
          onPointerOut: () => setHovered((now) => (now === slug ? null : now)),
        };
        return (
          <group key={slug} position={[...at]}>
            <mesh position={[...press.middle]} {...events}>
              <boxGeometry args={[...press.size]} />
              <meshBasicMaterial colorWrite={false} depthWrite={false} />
            </mesh>
            <Sign
              text={state === 'closed' ? closed : title}
              height={size.height}
              {...colours}
              background={marked && state !== 'closed' ? '#a8641c' : colours.background}
              glow={state === 'lit' ? 0.9 : slug === 'workshop' && lamps.length > 0 ? 0.35 : 0}
              position={[sign[0], sign[1] + size.middle, sign[2]]}
              rotation={[0, (SIGN_TURN * Math.PI) / 180, 0]}
              {...events}
            />
          </group>
        );
      })}
    </>
  );
}

/** The harbour, where every activity is a place that can be pressed. The page has the same places as links. */
export default function BaseScene({ activities, pointed, onOpen, onTrip, building, afloat, weather, from }: Props) {
  const calm = useReducedMotion();
  const language = useLanguage();
  const label = useWords(WORDS).scene(building && building.vehicle.title[language], afloat.map(({ vehicle }) => vehicle.words.launched[language]));
  return (
    <Stage label={label} shadowReach={34} still={calm} weather={weather} from={from}>
      <WithVehicles vehicles={[...afloat, ...(building ? [building] : [])].map(({ vehicle }) => vehicle)}>
        <View lit={activities.filter(({ state }) => state === 'lit').map(({ slug }) => slug)} />
        <StillShadows version={`${activities.map(({ state }) => state).join()} ${afloat.length}`} />
        <Harbour />
        <PassingBy />
        <Porpoises />
        <Crane at={CRANE_AT} hook={[3, 15, -9]} />
        {building && <Building {...building} />}
        {afloat.map((entry) => <Afloat key={entry.vehicle.slug} {...entry} />)}
        {afloat.filter(({ vehicle }) => vehicle.drives).map((entry) => <Waiting key={entry.vehicle.slug} entry={entry} onTrip={onTrip} />)}
        <Places activities={activities} pointed={pointed} onOpen={onOpen} />
      </WithVehicles>
    </Stage>
  );
}
