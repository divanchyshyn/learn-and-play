import { useState } from 'react';
import { useLanguage, useWords } from '../language/useLanguage';
import { Button, play, ReadAloud } from '../ui';
import type { PartDefinition } from '../vehicles/contract';
import { Help } from './Help';
import { Money } from './Money';
import { COUNTER, isCoin, moneyFor, offBy, totalOf } from './rules';
import type { Bill, Money as Value } from './rules';
import type { SkillId } from '../maths';
import { WORDS } from './words';
import styles from './Workshop.module.css';

interface Props {
  part: PartDefinition;
  bill: Bill;
  purse: number;
  skills: readonly SkillId[];
  /** `firstTry` is false after a mistake or a hint. */
  onPaid: (firstTry: boolean) => void;
  onBack: () => void;
}

/** Paying is the maths: the right amount has to be laid on the counter. A wrong one shows how much is missing. */
export function Pay({ part, bill, purse, skills, onPaid, onBack }: Props) {
  const language = useLanguage();
  const t = useWords(WORDS);
  const [laid, setLaid] = useState<readonly Value[]>([]);
  const [off, setOff] = useState<number | null>(null);
  const [helped, setHelped] = useState(false);
  const [hint, setHint] = useState(false);
  const { made } = bill;
  const name = part.name[language];

  const change = (next: readonly Value[]) => {
    setLaid(next);
    setOff(null);
    play('click');
  };
  const pay = () => {
    const by = offBy(bill, laid);
    setOff(by);
    if (by === 0) onPaid(!helped);
    else {
      setHelped(true);
      play('missed');
    }
  };

  const lines: [string, string][] =
    made.kind === 'sum' ? [[name, `${made.part} kr`], [part.work?.[language] ?? t.mounting, `${made.fitting} kr`]]
    : made.kind === 'several' ? [[`${made.count} ${part.pieces.name[language]}`, t.each(made.each)]]
    : made.kind === 'less' ? [[name, `${made.full} kr`], [t.discount, `−${made.off} kr`]]
    : [[name, `${bill.price} kr`]];
  const ask = t.asks(bill);
  const says = off === null ? ask : t.answer(bill, off);
  const read = (off === null ? [...lines.map(([what, price]) => `${what}: ${price}.`), ask].join(' ') : says).replaceAll(' kr', ' kroner');
  const limit = bill.way === 'change' ? bill.given : purse;

  return (
    <div className={`${styles.pay} ${hint ? styles.helped : ''}`}>
      <dl className={styles.bill}>
        {lines.map(([what, price]) => (
          <div key={what} style={{ display: 'contents' }}>
            <dt>{what}</dt>
            <dd>{price}</dd>
          </div>
        ))}
      </dl>
      <p className={styles.line}>
        <span role="status" className={off ? styles.missed : ''}>{says}</span>
        <ReadAloud text={read} />
      </p>
      <div className={styles.counter} role="group" aria-label={t.counter}>
        {hint && <p className={styles.total}>{t.onCounter(totalOf(laid))}</p>}
        {laid.map((value, i) => (
          <button key={i} type="button" className={`${styles.laid} ${isCoin(value) ? '' : styles.note}`} aria-label={t.takeBack(value)} onClick={() => change(laid.filter((_, k) => k !== i))}>
            <Money value={value} />
          </button>
        ))}
      </div>
      {hint && <Help problems={bill.problems} />}
      <div className={styles.purse} role="group" aria-label={t.money}>
        {moneyFor(bill, purse, skills).map((value) => (
          <button
            key={value}
            type="button"
            className={`${styles.give} ${isCoin(value) ? '' : styles.note}`}
            aria-label={t.lay(value)}
            disabled={laid.length >= COUNTER || totalOf(laid) + value > limit}
            onClick={() => change([...laid, value].sort((a, b) => b - a))}
          >
            <Money value={value} />
          </button>
        ))}
      </div>
      <div className={styles.row}>
        <Button onClick={onBack}>{t.back}</Button>
        {!hint && (
          <Button
            onClick={() => {
              setHint(true);
              setHelped(true);
            }}
          >
            {t.help}
          </Button>
        )}
        <Button look="primary" disabled={laid.length === 0} onClick={pay}>{t.pay}</Button>
      </div>
    </div>
  );
}
