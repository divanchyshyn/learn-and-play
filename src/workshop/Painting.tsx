import { useEffect, useMemo, useState } from 'react';
import { Link } from '../app/router';
import { newSeed } from '../app/seed';
import { WORDS as APP } from '../app/words';
import { useLanguage, useWords } from '../language/useLanguage';
import type { How } from '../maths';
import { progress } from '../progress';
import type { Progress } from '../progress';
import { Button, buttonClass, Icon, play, ReadAloud } from '../ui';
import type { PartDefinition } from '../vehicles/contract';
import { PAINTS, paintOf } from '../vehicles/paints';
import type { Paint } from '../vehicles/paints';
import type { VehicleEntry } from '../vehicles/registry';
import { Pay } from './Pay';
import { makeBill, paintOffer, paintPricedFor, priceText } from './rules';
import type { Bill } from './rules';
import { WORDS } from './words';
import styles from './Workshop.module.css';

/** Paint is sold as a part is. */
const sold = ({ id, name }: Paint): PartDefinition => ({
  id,
  name: { nb: WORDS.nb.paintName(name.nb), en: WORDS.en.paintName(name.en) },
  done: { nb: WORDS.nb.colour(name.nb), en: WORDS.en.colour(name.en) },
  pieces: { name: { nb: WORDS.nb.tins, en: WORDS.en.tins }, counts: [4, 5, 6, 7, 8, 9, 10] },
  work: { nb: WORDS.nb.labour, en: WORDS.en.labour },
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
  const language = useLanguage();
  const t = useWords(WORDS);
  const { toBase } = useWords(APP);
  const [chosen, setChosen] = useState<Paint | null>(null);
  const [bill, setBill] = useState<Bill | null>(null);
  const { slug } = vehicle;
  const { paint: wears = vehicle.paint, paints = [] } = state.vehicles[slug] ?? {};
  const { switches, vehicles: built } = state;
  const skills = useMemo(() => paintPricedFor({ switches, vehicles: built }), [switches, built]);
  const offers = useMemo(
    () => PAINTS.filter(({ id }) => id !== vehicle.paint).map((paint) => paintOffer(sold(paint), slug, { switches, vehicles: built })),
    [vehicle, slug, switches, built],
  );
  const offerOf = (paint: Paint) => offers.find(({ part }) => part === paint.id)!;
  // From now on these prices stay, whatever is bought or learned.
  useEffect(() => progress.keepOffers(slug, offers), [slug, offers]);

  const paid = (how: How) => {
    if (!bill) return;
    const { part, price, problems } = bill;
    if (!progress.buyPaint({ vehicle: vehicle.slug, paint: part, price, solved: problems.map((problem) => ({ problem, how })) })) return;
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
    ? t.earnMore(t.paintName(chosen.name[language]), offerOf(chosen).price, lacks)
    : `${vehicle.title[language]}. ${chosen ? t.colour(paintOf(wears)!.name[language]) : t.chooseColour}`;
  return (
    <>
      <p className={styles.line}>
        <span role="status">{text}</span>
        <ReadAloud text={text.replaceAll(' kr', ' kroner')} />
      </p>
      {lacks > 0 && <Link to={{ page: 'home' }} className={buttonClass('primary')}>{t.earn}</Link>}
      <ul className={styles.shelf}>
        {PAINTS.map((paint) => {
          return (
            <li key={paint.id}>
              <button
                type="button"
                className={styles.part}
                data-short={!has(paint) && offerOf(paint).price > state.kroner}
                aria-pressed={paint.id === wears}
                onClick={() => {
                  setChosen(paint);
                  play('click');
                  if (has(paint)) progress.wearPaint(vehicle.slug, paint.id === vehicle.paint ? null : paint.id);
                  else if (offerOf(paint).price <= state.kroner) setBill(makeBill(offerOf(paint), state.kroner, skills, newSeed()));
                }}
              >
                <span className={styles.colour}><span className={styles.swatch} style={{ background: paint.colour }} />{paint.name[language]}</span>{' '}
                {has(paint) ? paint.id === wears && <Icon name="check" size={20} /> : <span className={styles.price}>{priceText(offerOf(paint))}</span>}
              </button>
            </li>
          );
        })}
      </ul>
      <div className={styles.row}>
        {vehicles.length > 1 && <Button aria-label={t.previous} onClick={() => turn(-1)}>←</Button>}
        {building
          ? <Button onClick={onBuild}>{t.build(building.title[language])}</Button>
          : <Link to={{ page: 'home' }} className={buttonClass()}>{toBase}</Link>}
        {vehicles.length > 1 && <Button aria-label={t.next} onClick={() => turn(1)}>→</Button>}
      </div>
    </>
  );
}
