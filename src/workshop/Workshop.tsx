import { lazy, Suspense, useMemo, useState } from 'react';
import { Link } from '../app/router';
import { newSeed } from '../app/seed';
import { useTitle } from '../app/useTitle';
import { progress, useProgress } from '../progress';
import { hasWebGL } from '../three/support';
import { Button, buttonClass, play, PlayArea, ReadAloud } from '../ui';
import type { VehicleEntry } from '../vehicles/registry';
import { vehicles as allVehicles } from '../vehicles/registry';
import { Pay } from './Pay';
import { makeBill, priceText, pricedFor, shelfOf } from './rules';
import type { Bill } from './rules';
import type { Step } from './WorkshopScene';
import styles from './Workshop.module.css';

const WorkshopScene = lazy(() => import('./WorkshopScene'));

function Line({ text }: { text: string }) {
  return (
    <p className={styles.line}>
      <span role="status">{text}</span>
      <ReadAloud text={text.replaceAll(' kr', ' kroner')} />
    </p>
  );
}

/** Verkstedet: choose a part, pay for it, and see it mounted. */
export default function Workshop({ vehicles = allVehicles }: { vehicles?: readonly VehicleEntry[] }) {
  useTitle('Verkstedet');
  const state = useProgress((p) => p);
  const [chosen, setChosen] = useState<string | null>(null);
  const [bill, setBill] = useState<Bill | null>(null);
  /** A part that is paid for, until the player goes on. */
  const [bought, setBought] = useState<string | null>(null);
  const [step, setStep] = useState<Step>('choose');
  /** The vehicle that is shown stays the same while it is launched. */
  const [shown, setShown] = useState<string | null>(null);

  const next = vehicles.findIndex(({ slug }) => !state.vehicles[slug]?.launched);
  const at = shown === null ? next : vehicles.findIndex(({ slug }) => slug === shown);
  const vehicle = vehicles[at] ?? vehicles.at(-1)!;
  const built = state.vehicles[vehicle.slug];
  const before = state.vehicles[vehicles[vehicles.indexOf(vehicle) - 1]?.slug ?? ''];
  const skills = useMemo(() => pricedFor({ switches: state.switches }, built, before), [state.switches, built, before]);
  const shelf = useMemo(() => shelfOf(vehicle, built, skills, vehicle === vehicles[0]), [vehicle, built, skills, vehicles]);
  const finished = at === -1;
  const place = Math.max(0, vehicles.indexOf(vehicle));

  const partOf = (id: string | null) => vehicle.parts.find((part) => part.id === id);
  const item = shelf.find(({ part }) => part.id === chosen);
  // It is mounted in the saved progress at once. In the picture it hangs in the crane until it is in place.
  const mounted = (built?.parts ?? []).filter((part) => !(step === 'mounting' && part === bought));
  const is3D = hasWebGL();

  const inPlace = () => {
    play('clank');
    setStep('mounted');
  };
  const paid = (firstTry: boolean) => {
    if (!bill) return;
    const { part, price, problems } = bill;
    if (!progress.buyPart({ vehicle: vehicle.slug, part, price, solved: problems.map((problem) => ({ problem, firstTry })) })) return;
    play('coins');
    setBill(null);
    setBought(part);
    if (is3D) setStep('mounting');
  };
  const afloat = () => {
    play('solved');
    setStep('afloat');
  };
  const launch = () => {
    setShown(vehicle.slug);
    progress.launchVehicle(vehicle.slug);
    if (is3D) setStep('launching');
    else afloat();
  };
  const goOn = () => {
    setStep('choose');
    setBought(null);
    setChosen(null);
  };

  const controls = () => {
    if (step === 'afloat' || (finished && step === 'choose')) {
      const more = vehicles[next];
      return (
        <>
          <Line text={vehicle.words.launched} />
          <Link to={{ page: 'home' }} className={buttonClass('primary')}>Til basen</Link>
          {more && (
            <Button
              onClick={() => {
                setShown(null);
                goOn();
              }}
            >
              Bygg {more.title.toLowerCase()}
            </Button>
          )}
        </>
      );
    }
    if (step === 'launching') return <Line text={vehicle.words.leaving} />;
    if (bought) {
      const part = partOf(bought)!;
      if (step === 'mounting') return <Line text={`${part.name} heises på plass.`} />;
      return (
        <>
          <Line text={part.done} />
          <Button look="primary" autoFocus onClick={goOn}>Neste</Button>
        </>
      );
    }
    if (shelf.length === 0) {
      return (
        <>
          <Line text={`${vehicle.title} er ferdig.`} />
          <Button look="primary" onClick={launch}>{vehicle.words.launch}</Button>
        </>
      );
    }
    if (item && bill) {
      return <Pay key={bill.part} part={item.part} bill={bill} purse={state.kroner} skills={skills} onPaid={paid} onBack={() => { setBill(null); setChosen(null); }} />;
    }
    const lacks = item ? item.offer.price - state.kroner : 0;
    return (
      <>
        <Line text={item && lacks > 0 ? `${item.part.name}: ${item.offer.price} kr. Tjen ${lacks} kr til.` : 'Velg en del.'} />
        {item && lacks > 0 && <Link to={{ page: 'home' }} className={buttonClass('primary')}>Tjen kroner</Link>}
        <ul className={styles.shelf}>
          {shelf.map(({ part, offer }) => (
            <li key={part.id}>
              <button
                type="button"
                className={styles.part}
                data-short={offer.price > state.kroner}
                aria-pressed={part.id === chosen}
                onClick={() => {
                  setChosen(part.id);
                  setBill(offer.price > state.kroner ? null : makeBill(offer, state.kroner, skills, newSeed()));
                  play('click');
                }}
              >
                {part.name} <span className={styles.price}>{priceText(offer)}</span>
              </button>
            </li>
          ))}
        </ul>
      </>
    );
  };

  const names = mounted.map((id) => partOf(id)?.name).filter(Boolean);
  const scene = is3D ? (
    <Suspense>
      <WorkshopScene
        vehicle={vehicle}
        mounted={mounted}
        part={step === 'mounting' ? bought : step === 'choose' ? (item?.part.id ?? null) : null}
        latest={bought}
        step={finished && step === 'choose' ? 'afloat' : step}
        berth={place}
        onMounted={inPlace}
        onAfloat={afloat}
      />
    </Suspense>
  ) : (
    <div className={styles.flat}>
      <h2>{vehicle.title}</h2>
      <p>{names.length > 0 ? `Montert: ${names.join(', ')}.` : vehicle.words.bare}</p>
    </div>
  );

  return (
    <>
      <h1 className="visually-hidden">Verkstedet</h1>
      <PlayArea scene={scene}>{controls()}</PlayArea>
    </>
  );
}
