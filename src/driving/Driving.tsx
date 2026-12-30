import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { useTitle } from '../app/useTitle';
import { useLanguage, useWords } from '../language/useLanguage';
import { useProgress } from '../progress';
import { hum, noise, tone } from '../ui';
import type { Hum } from '../ui';
import type { Helm } from '../vehicles/contract';
import type { VehicleEntry } from '../vehicles/registry';
import { inHarbour } from '../vehicles/inHarbour';
import { Controls, GEARS, STOP } from './Controls';
import { WORDS } from './words';
import { mooredAt } from './world';
import styles from './Driving.module.css';

const DrivingScene = lazy(() => import('./DrivingScene'));

/** Seconds between two bumps that are heard. */
const QUIET_MS = 400;

/** Out with a finished vehicle. */
export default function Driving({ vehicle }: { vehicle: VehicleEntry }) {
  const language = useLanguage();
  const t = useWords(WORDS);
  useTitle(t.title);
  const built = useProgress((p) => p.vehicles);
  // The harbour does not change while the player is out in it.
  const [{ afloat, building }] = useState(() => inHarbour(built));
  const own = afloat.find((one) => one.vehicle === vehicle)!;
  const [others] = useState(() => afloat.filter((one) => one !== own));
  const [there] = useState(() => others.map(({ berth }) => mooredAt(berth, 11)));

  const helm = useRef<Helm>({ turn: 0, throttle: 0 });
  const [gear, setGear] = useState(STOP);
  const [ready, setReady] = useState(false);

  const engine = useRef<Hum | null>(null);
  useEffect(() => {
    const running = hum(46);
    engine.current = running;
    return () => running.stop();
  }, []);
  const shift = (to: number) => {
    setGear(to);
    helm.current.throttle = GEARS[to]!.power;
    engine.current?.set(helm.current.throttle);
  };

  const quietUntil = useRef(0);
  const bump = (speed: number) => {
    if (performance.now() < quietUntil.current) return;
    quietUntil.current = performance.now() + QUIET_MS;
    const volume = Math.min(0.3, speed * 0.05);
    tone({ frequency: 95, to: 55, duration: 0.3, volume });
    noise({ frequency: 260, duration: 0.18, volume });
  };

  return (
    <div className={styles.trip}>
      <h1 className="visually-hidden">{t.title}: {vehicle.title[language]}</h1>
      <div className={styles.scene}>
        <Suspense>
          <DrivingScene {...own} others={others} building={building} there={there} helm={helm} onBump={bump} onReady={setReady} />
        </Suspense>
      </div>
      {ready && <Controls gear={gear} onGear={shift} onTurn={(turn) => { helm.current.turn = turn; }} />}
    </div>
  );
}
