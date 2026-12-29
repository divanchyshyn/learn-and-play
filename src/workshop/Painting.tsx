import { useMemo, useState } from 'react';
import { Link } from '../app/router';
import { newSeed } from '../app/seed';
import { progress } from '../progress';
import type { Progress } from '../progress';
import { Button, buttonClass, Icon, play, ReadAloud } from '../ui';
import type { PartDefinition } from '../vehicles/contract';
import { PAINTS, paintOf } from '../vehicles/paints';
import type { Paint } from '../vehicles/paints';
import type { VehicleEntry } from '../vehicles/registry';
import { Pay } from './Pay';
import { makeBill, makePaintOffer, paintPricedFor, priceText } from './rules';
import type { Bill } from './rules';
import styles from './Workshop.module.css';

/** Paint is sold as a part is. */
const sold = ({ id, name }: Paint): PartDefinition => ({
  id,
  name: `${name} maling`,
  done: `Fargen er ${name.toLowerCase()}.`,
  pieces: { name: 'spann', counts: [4, 5, 6, 7, 8, 9, 10] },
  work: 'Arbeid',
});

interface Props {
  state: Progress;
  /** Those that are launched, and the one that is shown. */
  vehicles: readonly VehicleEntry[];
  vehicle: VehicleEntry;
  onTurnTo: (slug: string) => void;
  /** What is left to build, if anything. */
  building?: VehicleEntry;
  onBuild: () => void;
}

/** Launched vehicles can be painted. Paint that is bought once can be put on again for free. */
export function Painting({ state, vehicles, vehicle, onTurnTo, building, onBuild }: Props) {
  const [chosen, setChosen] = useState<Paint | null>(null);
  const [bill, setBill] = useState<Bill | null>(null);
  const { paint: wears = vehicle.paint, paints = [] } = state.vehicles[vehicle.slug] ?? {};
  const { switches, vehicles: built } = state;
  const skills = useMemo(() => paintPricedFor({ switches, vehicles: built }), [switches, built]);
  const offerOf = (paint: Paint) => makePaintOffer(sold(paint), skills, `${vehicle.slug} paint ${paints.length}`);

  const paid = (firstTry: boolean) => {
    if (!bill) return;
    const { part, price, problems } = bill;
    if (!progress.buyPaint({ vehicle: vehicle.slug, paint: part, price, solved: problems.map((problem) => ({ problem, firstTry })) })) return;
    play('solved');
    setBill(null);
  };
  const turn = (by: number) => {
    const at = vehicles.indexOf(vehicle);
    setChosen(null);
    onTurnTo(vehicles[(at + by + vehicles.length) % vehicles.length]!.slug);
    play('click');
  };

  if (chosen && bill) {
    return <Pay key={chosen.id} part={sold(chosen)} bill={bill} purse={state.kroner} skills={skills} onPaid={paid} onBack={() => { setBill(null); setChosen(null); }} />;
  }

  const has = (paint: Paint) => paint.id === vehicle.paint || paints.includes(paint.id);
  const lacks = chosen && !has(chosen) ? offerOf(chosen).price - state.kroner : 0;
  const text = chosen && lacks > 0
    ? `${chosen.name} maling: ${offerOf(chosen).price} kr. Tjen ${lacks} kr til.`
    : `${vehicle.title}. ${chosen ? `Fargen er ${paintOf(wears)!.name.toLowerCase()}.` : 'Velg en farge.'}`;
  return (
    <>
      <p className={styles.line}>
        <span role="status">{text}</span>
        <ReadAloud text={text.replaceAll(' kr', ' kroner')} />
      </p>
      {lacks > 0 && <Link to={{ page: 'home' }} className={buttonClass('primary')}>Tjen kroner</Link>}
      <ul className={styles.shelf}>
        {PAINTS.map((paint) => {
          const offer = offerOf(paint);
          return (
            <li key={paint.id}>
              <button
                type="button"
                className={styles.part}
                data-short={!has(paint) && offer.price > state.kroner}
                aria-pressed={paint.id === wears}
                onClick={() => {
                  setChosen(paint);
                  play('click');
                  if (has(paint)) progress.wearPaint(vehicle.slug, paint.id === vehicle.paint ? null : paint.id);
                  else if (offer.price <= state.kroner) setBill(makeBill(offer, state.kroner, skills, newSeed()));
                }}
              >
                <span className={styles.colour}><span className={styles.swatch} style={{ background: paint.colour }} />{paint.name}</span>{' '}
                {has(paint) ? paint.id === wears && <Icon name="check" size={20} /> : <span className={styles.price}>{priceText(offer)}</span>}
              </button>
            </li>
          );
        })}
      </ul>
      <div className={styles.row}>
        {vehicles.length > 1 && <Button aria-label="Forrige" onClick={() => turn(-1)}>←</Button>}
        {building
          ? <Button onClick={onBuild}>Bygg {building.title.toLowerCase()}</Button>
          : <Link to={{ page: 'home' }} className={buttonClass()}>Til basen</Link>}
        {vehicles.length > 1 && <Button aria-label="Neste" onClick={() => turn(1)}>→</Button>}
      </div>
    </>
  );
}
