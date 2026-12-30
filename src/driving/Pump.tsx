import { useState } from 'react';
import { Link } from '../app/router';
import { newSeed } from '../app/seed';
import { useLanguage, useWords } from '../language/useLanguage';
import { fuelIn, progress, useProgress } from '../progress';
import { Button, buttonClass, play, ReadAloud } from '../ui';
import type { PartDefinition } from '../vehicles/contract';
import type { VehicleEntry } from '../vehicles/registry';
import { Pay } from '../workshop/Pay';
import { makeBill } from '../workshop/rules';
import type { Bill } from '../workshop/rules';
import { Tank, useAmount } from './Gauge';
import { fuelOffers, fuelPricedFor, LITRE, thatFit } from './rules';
import { WORDS } from './words';
import styles from './Driving.module.css';

interface Props {
  vehicle: VehicleEntry;
  /** Closes it. Left out when the tank is empty. */
  onBack?: () => void;
  /** Left out when it is home already. */
  onTow?: () => void;
  onFilled: () => void;
}

/** Buying fuel: choose how much, and work out what it costs. */
export function Pump({ vehicle, onBack, onTow, onFilled }: Props) {
  const language = useLanguage();
  const t = useWords(WORDS);
  const energy = vehicle.drives!;
  const amountOf = useAmount(energy);
  const state = useProgress((p) => p);
  const { kroner } = state;
  const built = state.vehicles[vehicle.slug];
  const ml = fuelIn(built);
  const skills = fuelPricedFor(state, built);
  const offers = thatFit(fuelOffers(skills), ml);
  const [chosen, setChosen] = useState(() => Math.max(0, Math.min(2, offers.filter(({ offer }) => offer.price <= kroner).length - 1)));
  const [short, setShort] = useState(false);
  const [bill, setBill] = useState<Bill | null>(null);

  const at = Math.min(chosen, offers.length - 1);
  const now = offers[at];
  const amount = amountOf(now?.litres ?? 0);

  if (now && bill) {
    const part: PartDefinition = {
      id: 'fuel',
      name: { nb: WORDS.nb.sold(amount, energy.name.nb), en: WORDS.en.sold(amount, energy.name.en) },
      done: energy.name,
      pieces: { name: energy.unit.many, counts: [] },
    };
    const paid = (firstTry: boolean) => {
      const solved = bill.problems.map((problem) => ({ problem, firstTry }));
      if (!progress.buyFuel({ vehicle: vehicle.slug, ml: now.litres * LITRE, price: bill.price, solved })) return;
      play('coins');
      onFilled();
    };
    return <Pay part={part} bill={bill} purse={kroner} skills={skills} each={(price) => t.perUnit(price, energy.unit.one[language])} onPaid={paid} onBack={() => setBill(null)} />;
  }

  const cheapest = offers[0]?.offer.price ?? 0;
  const poor = offers.length > 0 && cheapest > kroner;
  const says = !now ? t.full
    : poor ? t.earnMore(amountOf(offers[0]!.litres), cheapest, cheapest - kroner)
    : short ? t.tooDear
    : t.howMuch;
  const text = onBack ? says : `${energy.empty[language]} ${says}`;
  const price = now && (now.offer.made.kind === 'several' ? t.priced(amount, now.offer.made.each) : t.whole(amount, now.offer.price));
  const choose = (by: number) => {
    setChosen(at + by);
    setShort(false);
    play('click');
  };
  const buy = () => {
    if (!now) return;
    if (now.offer.price > kroner) {
      setShort(true);
      play('missed');
    } else setBill(makeBill(now.offer, kroner, skills, newSeed()));
  };

  return (
    <>
      <p className={styles.line}>
        <span role="status">{text}</span>
        <ReadAloud text={[text, !poor && price].filter(Boolean).join(' ').replaceAll(' kr', ' kroner')} />
      </p>
      <Tank ml={ml} more={poor ? 0 : now?.litres} />
      {now && !poor && (
        <div className={styles.amount}>
          <Button aria-label={t.less} disabled={at === 0} onClick={() => choose(-1)}>−</Button>
          <output className={styles.price}>{price}</output>
          <Button aria-label={t.more} disabled={at === offers.length - 1} onClick={() => choose(1)}>+</Button>
        </div>
      )}
      <div className={styles.row}>
        {onBack && <Button onClick={onBack}>{t.back}</Button>}
        {!onBack && onTow && <Button onClick={onTow}>{energy.home[language]}</Button>}
        {poor && <Link to={{ page: 'home' }} className={buttonClass('primary')}>{t.earn}</Link>}
        {now && !poor && <Button look="primary" onClick={buy}>{t.buy}</Button>}
      </div>
    </>
  );
}
