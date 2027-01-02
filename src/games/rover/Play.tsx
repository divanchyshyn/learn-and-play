import { useEffect, useEffectEvent, useRef, useState } from 'react';
import type { GameProps } from '../contract';
import { MISSES } from '../misses';
import { TaskPanel } from '../TaskPanel';
import { SHOW_SECONDS, useTries } from '../tries';
import { useWords } from '../../language/useLanguage';
import { createRng } from '../../maths';
import { hasWebGL } from '../../three';
import { Button, noise, play, PlayArea, tone, useReducedMotion } from '../../ui';
import { Chain } from './Chain';
import { chainOf, drive, extend, isRightWay, knownOf, missOf, neighbours, yardsFor, YARDS_PER_LEVEL } from './rules';
import { Scene } from './Scene';
import { sumOf, termText, WORDS, written } from './words';
import styles from './Play.module.css';

/** Time on each tile, and how long the rover stands where it ended before that is taken as an answer. */
const STEP_MS = 520;
const STANDS = 0.9;
/** Seconds it takes the quickest who thinks to follow a way and add it up. */
const READING = 5;

const ARROWS = [
  { key: 'ArrowUp', sign: '↑', name: 'up', x: 0, y: -1 },
  { key: 'ArrowLeft', sign: '←', name: 'left', x: -1, y: 0 },
  { key: 'ArrowDown', sign: '↓', name: 'down', x: 0, y: 1 },
  { key: 'ArrowRight', sign: '→', name: 'right', x: 1, y: 0 },
] as const;

/** Plan a way across the yard, so that the battery is exactly right at the station. */
export default function Play({ level, chooseProblems, solveTask, finishLevel, nextTask, newSeed }: GameProps) {
  const t = useWords(WORDS);
  const misses = useWords(MISSES);
  const calm = useReducedMotion() || !hasWebGL();
  const deal = (at: number) => yardsFor(chooseProblems, at, createRng(newSeed()));
  const [yards, setYards] = useState(() => deal(level));
  const [at, setAt] = useState(0);
  const yard = yards[at]!;
  /** The way that is planned. */
  const [path, setPath] = useState<readonly number[]>([yard.start]);
  /** The way that was last driven, by the player or by the game. */
  const [driven, setDriven] = useState<readonly number[]>([yard.start]);
  /** How far along it the rover is while it drives. */
  const [step, setStep] = useState(0);
  /** `driven` at once: without motion the answer is told before the screen is drawn again. */
  const answered = useRef(driven);

  const tries = useTries({
    reading: READING,
    tell: (how) => {
      const itself = how === 'shown' || how === 'clicked';
      const way = itself ? yard.way : answered.current;
      solveTask(drive(yard, way).problems.map((problem) => ({ problem, how })));
      if (itself) {
        // The game drives a right way, from the start.
        setDriven(yard.way);
        setStep(calm ? drive(yard, yard.way).charges.length - 1 : 0);
      } else play('coins');
    },
  });

  const trip = drive(yard, driven);
  const last = trip.charges.length - 1;
  const showing = tries.phase === 'showing';
  const moving = (tries.busy || showing) && step < last;
  // At the start while the next way is planned. At the end of the way when it has answered.
  const where = tries.busy || showing ? Math.min(step, last) : tries.phase === 'done' ? last : 0;
  const route = tries.busy || showing || tries.phase === 'done' ? driven : path;
  /** The same way as the one that just missed: driving it again would only use up a try. */
  const again = tries.missed > 0 && path.join() === driven.join();
  const ready = path.at(-1) === yard.station && !again;

  const arrive = useEffectEvent(() => {
    const now = step + 1;
    setStep(now);
    const effect = yard.tiles[driven[now]!];
    if (effect && effect !== 'wall') {
      const gives = 'by' in effect ? effect.by > 0 : 'times' in effect;
      tone(gives ? { frequency: 330, to: 660, duration: 0.25, volume: 0.07 } : { frequency: 300, to: 170, duration: 0.25, volume: 0.07 });
    }
    noise({ frequency: 260, duration: 0.3, volume: 0.1, sharpness: 2 });
  });
  useEffect(() => {
    if (!moving) return;
    const wait = setTimeout(() => arrive(), showing ? Math.min(900, ((SHOW_SECONDS - 0.5) * 1000) / last) : STEP_MS);
    return () => clearTimeout(wait);
  }, [moving, showing, last, step]);

  const plan = (tile: number) => {
    if (!tries.open) return;
    const longer = extend(yard, path, tile);
    if (longer === path) return;
    play('click');
    setPath(longer);
  };
  const beside = (x: number, y: number): number | null => {
    const from = path.at(-1)!;
    const tile = from + y * yard.wide + x;
    return neighbours(yard, from).includes(tile) && (path.at(-1) !== yard.station || path.includes(tile)) ? tile : null;
  };
  const go = () => {
    if (!tries.open || !ready) return;
    const way = drive(yard, path);
    setDriven(path);
    answered.current = path;
    setStep(calm ? way.charges.length - 1 : 0);
    tries.answer(isRightWay(yard, path), calm ? 0 : ((way.charges.length - 1) * STEP_MS) / 1000 + STANDS);
  };

  const next = () => tries.goOn(() => {
    let following = yards[at + 1];
    if (!following) finishLevel();
    if (!nextTask()) return false;
    if (following) setAt(at + 1);
    else {
      const dealt = deal(level + 1);
      following = dealt[0]!;
      setYards(dealt);
      setAt(0);
    }
    setPath([following.start]);
    setDriven([following.start]);
    setStep(0);
    return true;
  });

  const onKey = useEffectEvent((event: KeyboardEvent) => {
    if (event.ctrlKey || event.metaKey || event.altKey || document.querySelector('dialog[open]')) return;
    const arrow = ARROWS.find(({ key }) => key === event.key);
    if (arrow) {
      event.preventDefault();
      const tile = beside(arrow.x, arrow.y);
      if (tile !== null) plan(tile);
    } else if (event.key === 'Backspace' && path.length > 1) plan(path.at(-2)!);
    else if (event.key === 'Enter' && !event.repeat && !(event.target instanceof Element && event.target.closest('button, a'))) {
      // Otherwise the same press goes on to the button that comes when the task is over.
      event.preventDefault();
      go();
    }
  });
  useEffect(() => {
    const listen = (event: KeyboardEvent) => onKey(event);
    document.addEventListener('keydown', listen);
    return () => document.removeEventListener('keydown', listen);
  }, []);

  const question = t.task(yard);
  const chain = chainOf(yard, driven);
  const known = knownOf(chain);
  const rest = chain.slice(known);
  const from = known > 0 ? chain[known - 1]!.after! : yard.charge;
  const right = chainOf(yard, yard.way);
  /** The links of the showing whose sum the rover has reached. */
  const reached = yard.way.slice(1, where + 1).filter((tile) => tile !== yard.station).length;
  const equation = (i: number): string => `${t.show(i > 1 ? right[i - 2]!.after! : yard.charge)} ${termText(right[i - 1]!.effect)} = ${t.show(right[i - 1]!.after!)}`;
  const lesson = {
    help: {
      picture: <Chain charge={yard.charge} links={chain} known={known} says={t.help(yard.charge, chain.slice(0, known), rest)} line={`${written(t.show(from), rest.map(({ effect }) => effect))} = ?`} />,
      says: t.help(yard.charge, chain.slice(0, known), rest),
    },
    show: {
      picture: <Chain charge={yard.charge} links={right} known={reached} says={t.shown(yard.charge, right)} line={reached > 0 ? equation(reached) : String(yard.charge)} />,
      says: t.shown(yard.charge, right),
    },
  };

  const arrow = ({ sign, name, x, y }: (typeof ARROWS)[number]) => {
    const tile = beside(x, y);
    return (
      <Button key={name} aria-label={tile === null ? t[name] : `${t[name]}: ${t.tileName(yard, tile)}`} disabled={!tries.open || tile === null} onClick={() => plan(tile!)}>
        <span className={styles.arrow}>{sign}</span>
      </Button>
    );
  };

  return (
    <PlayArea
      foot={t.level(level, at + 1, YARDS_PER_LEVEL)}
      scene={(
        <Scene
          yard={yard} path={route} step={where} charge={trip.charges[where]!}
          // The number is not read out when the player's own way is driven, so that a miss never tells how far off it was.
          gauge={tries.busy ? 'bar' : 'number'} solved={tries.phase === 'done' || (showing && where === last)} onTile={plan} label={t.scene(question)}
        />
      )}
    >
      <TaskPanel
        tries={tries}
        question={question}
        missed={misses[missOf(trip)]}
        solved={t.solved(yard.goal)}
        lesson={lesson}
        onNext={next}
      >
        <output className={tries.phase === 'helping' ? `${styles.sum} ${styles.spare}` : styles.sum} aria-label={t.trip}>{sumOf(yard, path)}</output>
        <div className={styles.pad} role="group" aria-label={t.plan}>
          {arrow(ARROWS[0])}
          <Button look="primary" disabled={!tries.open || !ready} onClick={go}>{t.go}</Button>
          {ARROWS.slice(1).map(arrow)}
        </div>
      </TaskPanel>
    </PlayArea>
  );
}
