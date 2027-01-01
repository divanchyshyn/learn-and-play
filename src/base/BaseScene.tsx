import { useThree } from '@react-three/fiber';
import type { ThreeEvent } from '@react-three/fiber';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLanguage, useWords } from '../language/useLanguage';
import { PassingBy, Porpoises } from '../driving/AfloatScene';
import { Crane, CRANE_AT, FitCamera, Harbour, Model, moored, Sign, Stage, StillShadows } from '../three';
import { useReducedMotion } from '../ui';
import { Afloat, Building } from '../vehicles/HarbourScene';
import type { InBuild, InHarbour } from '../vehicles/inHarbour';
import { InPose, useVehicle, WithVehicles } from '../vehicles/VehicleScene';
import { buildPlaces, placesFor, SIGN, SIGN_COLOURS, SIGN_TURN } from './places';
import { WORDS } from './words';

export interface BaseActivity {
  slug: string;
  title: string;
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
}

/** Lets a finger or the mouse pull the picture sideways. A phone does not show the whole harbour at once. */
function usePull(limit: number): number {
  const canvas = useThree((state) => state.gl.domElement);
  const width = useThree((state) => state.size.width);
  const [shift, setShift] = useState(0);
  const now = useRef(0);
  useEffect(() => {
    let from: { x: number; shift: number } | null = null;
    const down = (event: PointerEvent) => {
      from = { x: event.clientX, shift: now.current };
    };
    const move = (event: PointerEvent) => {
      if (!from) return;
      const pulled = from.shift - ((event.clientX - from.x) / width) * 34;
      now.current = Math.max(-limit, Math.min(limit, pulled));
      setShift(Math.round(now.current * 4) / 4);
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
  }, [canvas, width, limit]);
  return shift;
}

const AROUND = -32;
const right = [Math.cos((AROUND * Math.PI) / 180), -Math.sin((AROUND * Math.PI) / 180)] as const;

function View() {
  const upright = useThree((state) => state.size.width < state.size.height * 1.1);
  const shift = usePull(upright ? 20 : 12);
  const [x, z] = upright ? [-1, -3] : [1, -4];
  return (
    <FitCamera
      size={upright ? [21, 10, 24] : [42, 8, 34]}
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

function Places({ activities, pointed, onOpen }: Pick<Props, 'activities' | 'pointed' | 'onOpen'>) {
  const [hovered, setHovered] = useState<string | null>(null);
  const slugs = activities.map(({ slug }) => slug).join(' ');
  const places = useMemo(() => placesFor(slugs.split(' ')), [slugs]);
  const make = useCallback(() => buildPlaces(places), [places]);
  useEffect(() => {
    document.body.style.cursor = hovered ? 'pointer' : '';
    return () => {
      document.body.style.cursor = '';
    };
  }, [hovered]);

  return (
    <>
      <Model make={make} />
      {places.map(({ slug, at, sign, press }, i) => {
        const lit = slug === hovered || slug === pointed;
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
              text={activities[i]!.title}
              height={SIGN.height}
              {...SIGN_COLOURS}
              background={lit ? '#a8641c' : SIGN_COLOURS.background}
              position={[sign[0], sign[1] + SIGN.middle, sign[2]]}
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
export default function BaseScene({ activities, pointed, onOpen, onTrip, building, afloat }: Props) {
  const calm = useReducedMotion();
  const language = useLanguage();
  const label = useWords(WORDS).scene(building && building.vehicle.title[language], afloat.map(({ vehicle }) => vehicle.words.launched[language]));
  return (
    <Stage label={label} shadowReach={34} still={calm}>
      <WithVehicles vehicles={[...afloat, ...(building ? [building] : [])].map(({ vehicle }) => vehicle)}>
        <View />
        <StillShadows version={`${activities.length} ${afloat.length}`} />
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
