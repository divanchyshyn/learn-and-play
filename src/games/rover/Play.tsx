import { useEffect, useEffectEvent, useState } from 'react';
import type { GameProps } from '../contract';
import { useWords } from '../../language/useLanguage';
import { createRng } from '../../maths';
import { hasWebGL } from '../../three';
import { Button, noise, play, PlayArea, ReadAloud, tone, useReducedMotion } from '../../ui';
import { drive, extend, neighbours, yardsFor, YARDS_PER_LEVEL } from './rules';
import { Scene } from './Scene';
import { countAlong, sumOf, WORDS } from './words';
import styles from './Play.module.css';

/** Time on each tile. */
const STEP_MS = 520;

const ARROWS = [
  { key: 'ArrowUp', sign: '↑', name: 'up', x: 0, y: -1 },
  { key: 'ArrowLeft', sign: '←', name: 'left', x: -1, y: 0 },
  { key: 'ArrowDown', sign: '↓', name: 'down', x: 0, y: 1 },
  { key: 'ArrowRight', sign: '→', name: 'right', x: 1, y: 0 },
] as const;

/** Plan a way across the yard, so that the battery is exactly right at the station. */
export default function Play({ level, chooseProblems, solveTask, finishLevel, newSeed }: GameProps) {
  const t = useWords(WORDS);
  const calm = useReducedMotion() || !hasWebGL();
  const deal = (at: number) => yardsFor(chooseProblems, at, createRng(newSeed()));
  const [yards, setYards] = useState(() => deal(level));
  const [at, setAt] = useState(0);
  const yard = yards[at]!;
  const [path, setPath] = useState<readonly number[]>([yard.start]);
  /** Null while planning, otherwise where on the path the rover is. */
  const [step, setStep] = useState<number | null>(null);
  const [helped, setHelped] = useState(false);
  const [hint, setHint] = useState(false);

  const trip = drive(yard, path);
  const last = trip.charges.length - 1;
  const driving = step !== null && step < last;
  const done = step !== null && step === last;
  const solved = done && trip.off === 0;
  const ready = path.at(-1) === yard.station;

  const forward = useEffectEvent(() => {
    const now = calm ? last : step! + 1;
    setStep(now);
    const effect = yard.tiles[path[now]!];
    if (effect && effect !== 'wall') {
      const gives = 'by' in effect ? effect.by > 0 : 'times' in effect;
      tone(gives ? { frequency: 330, to: 660, duration: 0.25, volume: 0.07 } : { frequency: 300, to: 170, duration: 0.25, volume: 0.07 });
    }
    noise({ frequency: 260, duration: 0.3, volume: 0.1, sharpness: 2 });
    if (now < last) return;
    if (trip.off !== 0) {
      setHelped(true);
      play('missed');
      return;
    }
    play('solved');
    solveTask(trip.problems.map((problem) => ({ problem, firstTry: !helped })));
  });
  useEffect(() => {
    if (!driving) return;
    const wait = setTimeout(() => forward(), calm ? 0 : STEP_MS);
    return () => clearTimeout(wait);
  }, [driving, step, calm]);

  const plan = (tile: number) => {
    if (driving || solved) return;
    const longer = extend(yard, path, tile);
    if (longer === path && !done) return;
    play('click');
    setPath(longer);
    setStep(null);
  };
  const beside = (x: number, y: number): number | null => {
    const from = path.at(-1)!;
    const tile = from + y * yard.wide + x;
    return neighbours(yard, from).includes(tile) && (path.at(-1) !== yard.station || path.includes(tile)) ? tile : null;
  };
  const go = () => {
    if (ready && !driving && !solved) setStep(0);
  };

  const next = () => {
    let following = yards[at + 1];
    if (following) setAt(at + 1);
    else {
      finishLevel();
      const dealt = deal(level + 1);
      following = dealt[0]!;
      setYards(dealt);
      setAt(0);
    }
    setPath([following.start]);
    setStep(null);
    setHelped(false);
    setHint(false);
  };

  const onKey = useEffectEvent((event: KeyboardEvent) => {
    if (event.ctrlKey || event.metaKey || event.altKey || document.querySelector('dialog[open]')) return;
    const arrow = ARROWS.find(({ key }) => key === event.key);
    if (arrow) {
      event.preventDefault();
      const tile = beside(arrow.x, arrow.y);
      if (tile !== null) plan(tile);
    } else if (event.key === 'Backspace' && path.length > 1) plan(path.at(-2)!);
    else if (event.key === 'Enter' && !(event.target instanceof Element && event.target.closest('button, a'))) go();
  });
  useEffect(() => {
    const listen = (event: KeyboardEvent) => onKey(event);
    document.addEventListener('keydown', listen);
    return () => document.removeEventListener('keydown', listen);
  }, []);

  const question = t.task(yard);
  const says = done ? t.result(trip) : question;
  const both = done && !solved;
  const arrow = ({ sign, name, x, y }: (typeof ARROWS)[number]) => {
    const tile = beside(x, y);
    return (
      <Button key={name} aria-label={tile === null ? t[name] : `${t[name]}: ${t.tileName(yard, tile)}`} disabled={driving || tile === null} onClick={() => plan(tile!)}>
        <span className={styles.arrow}>{sign}</span>
      </Button>
    );
  };

  return (
    <PlayArea foot={t.level(level, at + 1, YARDS_PER_LEVEL)} scene={<Scene yard={yard} path={path} step={step ?? 0} charge={trip.charges[step ?? 0]!} solved={solved} onTile={plan} label={t.scene(question)} />}>
      <div className={styles.line}>
        <p>
          <span role="status">{says}</span>
          {both && <><br />{question}</>}
        </p>
        <ReadAloud text={both ? `${says} ${question}` : says} />
      </div>
      <output className={styles.sum} aria-label={t.trip}>{sumOf(yard, path)}{solved && ` = ${yard.goal}`}</output>
      {hint && !solved && <p className={styles.count}>{countAlong(yard, path, t.show)}</p>}
      {solved ? (
        <Button look="primary" onClick={next} autoFocus>{t.next}</Button>
      ) : (
        <div className={styles.pad} role="group" aria-label={t.plan}>
          <Button
            disabled={hint}
            onClick={() => {
              setHint(true);
              setHelped(true);
            }}
          >
            {t.help}
          </Button>
          {arrow(ARROWS[0])}
          <Button look="primary" disabled={!ready || driving || done} onClick={go}>{t.go}</Button>
          {ARROWS.slice(1).map(arrow)}
        </div>
      )}
    </PlayArea>
  );
}
