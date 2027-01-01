import { lazy, memo, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { useTitle } from '../app/useTitle';
import { navigate } from '../app/router';
import { useLanguage, useWords } from '../language/useLanguage';
import { fuelIn, progress, useProgress } from '../progress';
import { moored } from '../three/harbour/places';
import { Button, engineOf, noise, play, ReadAloud, tone } from '../ui';
import type { Engine } from '../ui';
import type { Helm } from '../vehicles/contract';
import type { VehicleEntry } from '../vehicles/registry';
import { preloadVehicles } from '../vehicles/registry';
import { inHarbour } from '../vehicles/inHarbour';
import { Altimeter } from './Altimeter';
import { Controls, GEARS, STOP } from './Controls';
import { Empty } from './Empty';
import type { Hull } from './floating';
import { Found } from './Found';
import { Gauge } from './Gauge';
import type { Reached } from './heights';
import { Pump } from './Pump';
import { ANSWERS, horn } from './sounds';
import { newTrip, towHome } from './trip';
import type { Trip } from './trip';
import { WORDS } from './words';
import { mooredAt, ON_SLIP } from './world';
import type { Place } from './world';
import styles from './Driving.module.css';

/** Everything it is given stays the same while the player drives, so that React leaves the picture alone. */
const DrivingScene = memo(lazy(() => import('./DrivingScene')));

/** Between two bumps that are heard. */
const QUIET_MS = 400;
/** How long it says what was found. */
const NEWS_MS = 7000;
/** The picture is dark for this long while the vehicle is towed home. As in the style sheet. */
const DARK_MS = 500;

const atBerth = (berth: number): Hull => {
  const { position: [x, , z], heading } = moored(berth, 0);
  return { x, z, heading: (heading * Math.PI) / 180, vx: 0, vz: 0, spin: 0 };
};

/** Out with a finished vehicle. */
export default function Driving({ vehicle }: { vehicle: VehicleEntry }) {
  const { slug } = vehicle;
  const drives = vehicle.drives!;
  const language = useLanguage();
  const t = useWords(WORDS);
  useTitle(t.title);
  const found = useProgress((p) => p.found);
  // Not how much there is: that changes every second, and only the gauge shows it.
  const empty = useProgress((p) => fuelIn(p.vehicles[slug]) === 0);
  // The harbour does not change while the player is out in it.
  const [{ afloat, building }] = useState(() => inHarbour(progress.store.getState().vehicles));
  const own = afloat.find((one) => one.vehicle === vehicle)!;
  const [others] = useState(() => afloat.filter((one) => one !== own));
  useEffect(() => preloadVehicles([...afloat, ...(building ? [building] : [])].map((one) => one.vehicle)), [afloat, building]);
  const [there] = useState(() => [
    ...others.map(({ berth }) => mooredAt(berth, 11)),
    ...(building ? [ON_SLIP] : []),
    // The float it came from.
    ...(drives.rests ? [{ ...mooredAt(own.berth, 6), top: drives.rests }] : []),
  ]);
  const [berth] = useState(() => atBerth(own.berth));
  /** Those that can be taken out, in the order they were built. */
  const [fleet] = useState(() => afloat.filter((one) => one.vehicle.drives).map((one) => one.vehicle.slug));

  const trip = useRef<Trip>(newTrip(berth, drives.rests));
  const helm = useRef<Helm>({ turn: 0, throttle: 0 });
  const [gear, setGear] = useState(STOP);
  const [ready, setReady] = useState(false);
  const [buying, setBuying] = useState(false);
  /** It has left its berth, so it can be towed back. */
  const [away, setAway] = useState(false);
  /** Goes up each time it is towed. */
  const [towed, setTowed] = useState(0);
  const [dark, setDark] = useState(false);
  const [inSpace, setInSpace] = useState(false);

  const engine = useRef<Engine | null>(null);
  useEffect(() => {
    const running = engineOf(drives.engine);
    engine.current = running;
    return () => running.stop();
  }, [drives]);

  const shift = useCallback((to: number) => {
    setGear(to);
    helm.current.throttle = GEARS[to]!.power;
    if (to !== STOP) setAway(true);
  }, []);
  const lift = (to: number) => {
    helm.current.lift = to;
    if (to !== 0) setAway(true);
  };
  const stop = useCallback(() => {
    shift(STOP);
    helm.current.turn = 0;
    helm.current.lift = 0;
  }, [shift]);
  const turnTo = (by: number) => {
    play('click');
    navigate({ page: 'drive', slug: fleet[(fleet.indexOf(slug) + by + fleet.length) % fleet.length]! });
  };

  useEffect(() => {
    const out = trip.current;
    return () => progress.burnFuel(slug, Math.floor(out.burnt));
  }, [slug]);
  const burn = useCallback((used: number) => {
    progress.burnFuel(slug, used);
    if (fuelIn(progress.store.getState().vehicles[slug]) === 0) stop();
  }, [slug, stop]);

  /** A place, or a new height. Space is both, and says the same. */
  const [news, setNews] = useState<{ place: Place } | { reached: Reached } | null>(null);
  useEffect(() => {
    if (!news) return undefined;
    const old = setTimeout(() => setNews(null), NEWS_MS);
    return () => clearTimeout(old);
  }, [news]);
  const arrive = useCallback((place: Place) => {
    if (!progress.find(place)) return;
    setNews({ place });
    play('solved');
    ANSWERS[place]?.();
  }, []);
  // What is found for the first time is not taken away by something that is told on every flight.
  const reach = useCallback((reached: Reached) => setNews((now) => (now && 'place' in now ? now : { reached })), []);
  const told = news && ('place' in news ? t.found[news.place] : t.reached[news.reached]);

  const quietUntil = useRef(0);
  const bump = useCallback((speed: number) => {
    if (performance.now() < quietUntil.current) return;
    quietUntil.current = performance.now() + QUIET_MS;
    const volume = Math.min(0.3, speed * 0.05);
    tone({ frequency: 95, to: 55, duration: 0.3, volume });
    noise({ frequency: 260, duration: 0.18, volume });
  }, []);
  const warn = useCallback(() => horn(), []);
  const work = useCallback((power: number | null) => engine.current?.set(power), []);

  useEffect(() => {
    if (!dark) return undefined;
    const home = setTimeout(() => {
      towHome(trip.current, berth, drives.rests);
      setTowed((times) => times + 1);
      setAway(false);
      setDark(false);
    }, DARK_MS);
    return () => clearTimeout(home);
  }, [dark, berth, drives]);

  const pumping = ready && buying;
  // In space it can be steered without fuel too.
  const steers = !empty || inSpace;
  const open = () => {
    stop();
    setBuying(true);
  };
  return (
    <div className={styles.trip}>
      <h1 className="visually-hidden">{t.title}: {vehicle.title[language]}</h1>
      <div className={styles.scene} data-dark={dark}>
        <Suspense>
          <DrivingScene
            {...own}
            others={others}
            building={building}
            there={there}
            trip={trip}
            helm={helm}
            found={found}
            towed={towed}
            onBurn={burn}
            onPlace={arrive}
            onSpace={setInSpace}
            onBump={bump}
            onWarned={warn}
            onPower={work}
            onReady={setReady}
          />
        </Suspense>
      </div>
      {ready && (
        <div className={styles.top}>
          {!pumping && <Gauge energy={drives} slug={slug} onOpen={open} />}
          <Found places={drives.places} found={found} />
        </div>
      )}
      {ready && told && !pumping && (
        <p className={styles.news}>
          <span role="status">{told}</span>
          <ReadAloud text={told} />
        </p>
      )}
      {ready && !pumping && gear === STOP && !news && fleet.length > 1 && (
        <div className={styles.fleet}>
          <Button aria-label={t.previous} onClick={() => turnTo(-1)}>←</Button>
          <Button aria-label={t.next} onClick={() => turnTo(1)}>→</Button>
        </div>
      )}
      {ready && !pumping && drives.places.includes('space') && <Altimeter trip={trip} rests={drives.rests} onReach={reach} />}
      {ready && !pumping && steers && <Controls gear={gear} onGear={shift} onTurn={(turn) => { helm.current.turn = turn; }} onLift={drives.lever ? lift : undefined} lever={drives.lever} />}
      {ready && !pumping && !steers && <Empty energy={drives} onFill={open} onTow={away && !dark ? () => setDark(true) : undefined} />}
      {pumping && (
        <div className={styles.pump}>
          <Pump vehicle={vehicle} onBack={() => setBuying(false)} onFilled={() => setBuying(false)} />
        </div>
      )}
    </div>
  );
}
