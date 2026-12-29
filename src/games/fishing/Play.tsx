import { useEffect, useEffectEvent, useState } from 'react';
import type { GameProps } from '../contract';
import { useWords } from '../../language/useLanguage';
import { createRng, problemOf } from '../../maths';
import { hasWebGL } from '../../three';
import { Button, GroupRows, MathsHint, noise, play, PlayArea, ReadAloud, tone, useReducedMotion } from '../../ui';
import { deliver, ordersFor, ORDERS_PER_LEVEL, problemsIn } from './rules';
import { Scene, WEIGHS } from './Scene';
import { sumOf, WORDS } from './words';
import styles from './Play.module.css';

type Weighing = 'no' | 'swings' | 'done';

/** Catch fish that weigh exactly what the harbour asks for, and let the wrong ones go. */
export default function Play({ level, chooseProblems, solveTask, finishLevel, newSeed }: GameProps) {
  const t = useWords(WORDS);
  const calm = useReducedMotion() || !hasWebGL();
  const deal = (at: number) => ordersFor((count) => chooseProblems(count), at, createRng(newSeed()));
  const [orders, setOrders] = useState(() => deal(level));
  const [at, setAt] = useState(0);
  const [trip, setTrip] = useState(1);
  const order = orders[at]!;
  const [caught, setCaught] = useState<readonly number[]>(order.aboard);
  const [weighing, setWeighing] = useState<Weighing>('no');
  const [helped, setHelped] = useState(false);
  const [hint, setHint] = useState(false);

  const outcome = weighing === 'done' ? deliver(order, caught) : null;
  const right = outcome?.kind === 'right';

  const weighed = useEffectEvent(() => {
    setWeighing('done');
    if (deliver(order, caught).kind !== 'right') {
      setHelped(true);
      play('missed');
      return;
    }
    play('solved');
    tone({ frequency: 58, to: 84, delay: 0.9, duration: 2, shape: 'sawtooth', volume: 0.05 });
    solveTask(problemsIn(order, caught).map((problem) => ({ problem, firstTry: !helped })));
  });
  useEffect(() => {
    if (weighing !== 'swings') return;
    const wait = setTimeout(() => weighed(), calm ? 0 : WEIGHS * 1000);
    return () => clearTimeout(wait);
  }, [weighing, calm]);

  const press = (fish: number) => {
    if (weighing === 'swings' || right) return;
    const back = caught.includes(fish);
    noise({ frequency: 700, delay: calm ? 0 : 0.4, duration: 0.3, volume: 0.12, sharpness: 0.6 });
    tone({ frequency: back ? 300 : 200, to: back ? 200 : 300, duration: 0.5, shape: 'triangle', volume: 0.04 });
    setCaught(back ? caught.filter((other) => other !== fish) : [...caught, fish]);
    setWeighing('no');
  };

  const next = () => {
    let following = orders[at + 1];
    if (following) setAt(at + 1);
    else {
      finishLevel();
      const dealt = deal(level + 1);
      following = dealt[0]!;
      setOrders(dealt);
      setAt(0);
    }
    setTrip(trip + 1);
    setCaught(following.aboard);
    setWeighing('no');
    setHelped(false);
    setHint(false);
  };

  const question = t.task(order);
  const says = outcome ? t.result(order, caught, outcome) : question;
  const both = outcome !== null && !right;
  const total = caught.reduce((sum, i) => sum + order.fish[i]!, 0);

  const help = () => {
    if (order.kind === 'cut') return <p className={styles.table}>{Array.from({ length: 10 }, (_, i) => (i + 1) * order.each).join('  ')}</p>;
    // First how much all the boxes hold, then how far the catch is from it.
    if (order.boxes && caught.length === 0) return <GroupRows rows={order.boxes.count} columns={order.boxes.each} />;
    if (total === order.goal || total > order.scale) return null;
    return <MathsHint problem={problemOf('plus', Math.min(total, order.goal), Math.abs(order.goal - total), 'b')} />;
  };

  return (
    <PlayArea foot={t.level(level, at + 1, ORDERS_PER_LEVEL)} scene={<Scene order={order} trip={trip} caught={caught} outcome={outcome} onFish={press} label={t.scene(question)} />}>
      <div className={styles.line}>
        <p>
          <span role="status">{says}</span>
          {both && <><br />{question}</>}
        </p>
        <ReadAloud text={t.spoken(both ? `${says} ${question}` : says)} />
      </div>
      {right ? (
        <Button look="primary" onClick={next} autoFocus>{t.next}</Button>
      ) : (
        <>
          <div className={styles.fish} role="group" aria-label={t.fish}>
            {order.fish.map((weight, i) => (
              <Button key={i} look={caught.includes(i) ? 'primary' : 'plain'} aria-pressed={caught.includes(i)} disabled={weighing === 'swings'} onClick={() => press(i)}>
                {weight} kg
              </Button>
            ))}
          </div>
          <output className={styles.sum} aria-label={t.caught}>{sumOf(order, caught) || '\u00a0'}</output>
          {hint && help()}
          <div className={styles.actions}>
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
            <Button
              look="primary"
              disabled={weighing !== 'no' || caught.length === 0}
              onClick={() => {
                tone({ frequency: 420, to: 380, duration: 0.5, shape: 'triangle', volume: 0.04 });
                setWeighing('swings');
              }}
            >
              {t.deliver}
            </Button>
          </div>
        </>
      )}
    </PlayArea>
  );
}
