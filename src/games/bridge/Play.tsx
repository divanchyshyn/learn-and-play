import { useEffect, useEffectEvent, useState } from 'react';
import type { GameProps } from '../contract';
import { useWords } from '../../language/useLanguage';
import { createRng, problemOf } from '../../maths';
import { hasWebGL } from '../../three';
import { Button, GroupRows, MathsHint, play, PlayArea, ReadAloud, tone, useReducedMotion } from '../../ui';
import { BRIDGES_PER_LEVEL, bridgesFor, build, MOST_EQUAL, problemsIn } from './rules';
import type { Bridge, Choice } from './rules';
import { LAYS, Scene } from './Scene';
import type { Laid } from './Scene';
import { sumOf, WORDS } from './words';
import styles from './Play.module.css';

const nothing = (bridge: Bridge): Choice =>
  bridge.kind === 'mixed' ? { beams: [] } : { length: bridge.kind === 'carry' ? bridge.each : bridge.stock[0]!, count: 0 };

const isEmpty = (choice: Choice): boolean => ('beams' in choice ? choice.beams.length === 0 : choice.count === 0);

/** Choose beams that fill the opening exactly. The crane lays them, and the lorry drives over. */
export default function Play({ level, chooseProblems, solveTask, finishLevel, newSeed }: GameProps) {
  const t = useWords(WORDS);
  const calm = useReducedMotion() || !hasWebGL();
  const deal = (at: number) => bridgesFor((count) => chooseProblems(count), at, createRng(newSeed()));
  const [bridges, setBridges] = useState(() => deal(level));
  const [at, setAt] = useState(0);
  const bridge = bridges[at]!;
  const [choice, setChoice] = useState<Choice>(() => nothing(bridge));
  const [laid, setLaid] = useState<Laid | null>(null);
  const [arrived, setArrived] = useState(false);
  const [helped, setHelped] = useState(false);
  const [hint, setHint] = useState(false);

  const busy = laid !== null && !arrived;
  const fits = arrived && laid!.off === 0;

  const arrive = useEffectEvent(() => {
    setArrived(true);
    if (laid!.off !== 0) {
      setHelped(true);
      play('missed');
      return;
    }
    play('clank');
    play('solved');
    tone({ frequency: 62, to: 88, delay: 0.3, duration: 2.4, shape: 'sawtooth', volume: 0.05 });
    solveTask(problemsIn(bridge, laid!.choice).map((problem) => ({ problem, firstTry: !helped })));
  });
  const id = laid?.id;
  useEffect(() => {
    if (id === undefined) return;
    const wait = setTimeout(() => arrive(), calm ? 0 : LAYS * 1000);
    return () => clearTimeout(wait);
  }, [id, calm]);

  const choose = (next: Choice) => {
    play('click');
    setChoice(next);
    setLaid(null);
    setArrived(false);
  };
  const lay = () => {
    tone({ frequency: 140, to: 190, duration: LAYS, shape: 'triangle', volume: 0.05 });
    setLaid({ ...build(bridge, choice), choice, id: (laid?.id ?? 0) + 1 });
    setArrived(false);
  };

  const next = () => {
    let following = bridges[at + 1];
    if (following) setAt(at + 1);
    else {
      finishLevel();
      const dealt = deal(level + 1);
      following = dealt[0]!;
      setBridges(dealt);
      setAt(0);
    }
    setChoice(nothing(following));
    setLaid(null);
    setArrived(false);
    setHelped(false);
    setHint(false);
  };

  const question = t.task(bridge);
  const says = arrived ? t.result(bridge, laid!.choice, laid!) : question;
  const both = arrived && !fits;
  const now = build(bridge, choice);
  // What is chosen and what is left on a number line, or the equal beams as rows to count.
  const help = !hint || isEmpty(choice) ? null
    : 'count' in choice ? <GroupRows rows={choice.count} columns={choice.length} />
    : now.off < 0 ? <MathsHint problem={problemOf('plus', now.total, -now.off, 'b')} /> : null;

  return (
    <PlayArea foot={t.level(level, at + 1, BRIDGES_PER_LEVEL)} scene={<Scene bridge={bridge} laid={laid} arrived={arrived} label={t.scene(question)} />}>
      <div className={styles.line}>
        <p>
          <span role="status">{says}</span>
          {both && <><br />{question}</>}
        </p>
        <ReadAloud text={t.spoken(both ? `${says} ${question}` : says)} />
      </div>
      {fits ? (
        <Button look="primary" onClick={next} autoFocus>{t.next}</Button>
      ) : (
        <>
          {bridge.kind !== 'carry' && (
            <div className={styles.stock} role="group" aria-label={t.beams}>
              {bridge.stock.map((length, place) => {
                const chosen = 'beams' in choice ? choice.beams.includes(place) : choice.length === length;
                return (
                  <Button
                    key={place}
                    look={chosen ? 'primary' : 'plain'}
                    aria-pressed={chosen}
                    disabled={busy}
                    onClick={() => choose('beams' in choice
                      ? { beams: chosen ? choice.beams.filter((other) => other !== place) : [...choice.beams, place] }
                      : { ...choice, length })}
                  >
                    {length} m
                  </Button>
                );
              })}
            </div>
          )}
          {'count' in choice ? (
            <div className={styles.count} role="group" aria-label={t.count}>
              <Button aria-label={t.fewer} disabled={busy || choice.count === 0} onClick={() => choose({ ...choice, count: choice.count - 1 })}>−</Button>
              <output className={styles.sum} aria-label={t.chosen}>{sumOf(bridge, choice)}{bridge.kind === 'carry' ? ' t' : ' m'}</output>
              <Button aria-label={t.more} disabled={busy || choice.count === MOST_EQUAL} onClick={() => choose({ ...choice, count: choice.count + 1 })}>+</Button>
            </div>
          ) : (
            <output className={styles.sum} aria-label={t.chosen}>{sumOf(bridge, choice) || '\u00a0'}</output>
          )}
          {help}
          <div className={styles.actions}>
            {!hint && (
              <Button
                disabled={isEmpty(choice)}
                onClick={() => {
                  setHint(true);
                  setHelped(true);
                }}
              >
                {t.help}
              </Button>
            )}
            <Button look="primary" disabled={busy || isEmpty(choice) || laid !== null} onClick={lay}>{t.lay}</Button>
          </div>
        </>
      )}
    </PlayArea>
  );
}
