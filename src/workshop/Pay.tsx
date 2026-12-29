import { useState } from 'react';
import { Button, play, ReadAloud } from '../ui';
import type { PartDefinition } from '../vehicles/contract';
import { Help } from './Help';
import { Money } from './Money';
import { COUNTER, isCoin, moneyFor, offBy, totalOf } from './rules';
import type { Bill, Money as Value } from './rules';
import type { SkillId } from '../maths';
import styles from './Workshop.module.css';

/** What the bill asks for, in one short line. */
function asks({ way, price, given, made }: Bill): string {
  if (way === 'change') return `Du gir ${given} kr. Legg det du får tilbake.`;
  if (way === 'rest') return `${given} kr er betalt. Legg resten.`;
  return made.kind === 'whole' ? `Legg ${price} kr.` : 'Legg det alt koster.';
}

/** What was wrong with the money. What is paid already stays in the line, or the amount to lay cannot be found again. */
export function answers({ way, given }: Bill, off: number): string {
  const by = Math.abs(off);
  if (way === 'change') return `Du gir ${given} kr. Du får ${by} kr for ${off < 0 ? 'lite' : 'mye'} tilbake.`;
  const wrong = off < 0 ? `Det mangler ${by} kr.` : `Det er ${by} kr for mye.`;
  return way === 'rest' ? `${given} kr er betalt. ${wrong}` : wrong;
}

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
  const [laid, setLaid] = useState<readonly Value[]>([]);
  const [off, setOff] = useState<number | null>(null);
  const [helped, setHelped] = useState(false);
  const [hint, setHint] = useState(false);
  const { made } = bill;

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
    made.kind === 'sum' ? [[part.name, `${made.part} kr`], [part.work ?? 'Montering', `${made.fitting} kr`]]
    : made.kind === 'several' ? [[`${made.count} ${part.pieces.name}`, `${made.each} kr hver`]]
    : made.kind === 'less' ? [[part.name, `${made.full} kr`], ['Avslag', `−${made.off} kr`]]
    : [[part.name, `${bill.price} kr`]];
  const ask = asks(bill);
  const says = off === null ? ask : answers(bill, off);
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
      <div className={styles.counter} role="group" aria-label="Disken">
        {hint && <p className={styles.total}>På disken: {totalOf(laid)} kr</p>}
        {laid.map((value, i) => (
          <button key={i} type="button" className={`${styles.laid} ${isCoin(value) ? '' : styles.note}`} aria-label={`Ta tilbake ${value} kr`} onClick={() => change(laid.filter((_, k) => k !== i))}>
            <Money value={value} />
          </button>
        ))}
      </div>
      {hint && <Help problems={bill.problems} />}
      <div className={styles.purse} role="group" aria-label="Penger">
        {moneyFor(bill, purse, skills).map((value) => (
          <button
            key={value}
            type="button"
            className={`${styles.give} ${isCoin(value) ? '' : styles.note}`}
            aria-label={`Legg ${value} kr`}
            disabled={laid.length >= COUNTER || totalOf(laid) + value > limit}
            onClick={() => change([...laid, value].sort((a, b) => b - a))}
          >
            <Money value={value} />
          </button>
        ))}
      </div>
      <div className={styles.row}>
        <Button onClick={onBack}>Tilbake</Button>
        {!hint && (
          <Button
            onClick={() => {
              setHint(true);
              setHelped(true);
            }}
          >
            Hjelp
          </Button>
        )}
        <Button look="primary" disabled={laid.length === 0} onClick={pay}>Betal</Button>
      </div>
    </div>
  );
}
