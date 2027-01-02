import { useEffect, useEffectEvent, useMemo, useState } from 'react';
import type { GameProps } from '../contract';
import { MISSES } from '../misses';
import { TaskPanel } from '../TaskPanel';
import { SHOW_SECONDS, useTries } from '../tries';
import { useWords } from '../../language/useLanguage';
import { createRng } from '../../maths';
import { hasWebGL } from '../../three';
import { Button, noise, play, PlayArea, tone, useReducedMotion } from '../../ui';
import type { Print } from './picture';
import { helpFor, isFound, isSwapped, lastOf, placeOf, READING, same, showFor, spotAt, tasksFor, walk } from './rules';
import type { Mark, Spot, Task, Way } from './rules';
import { SAIL, SCAN, Scene } from './Scene';
import { WORDS } from './words';
import styles from './Play.module.css';

const ARROWS = [
  { key: 'ArrowLeft', sign: '←', way: 'west' },
  { key: 'ArrowDown', sign: '↓', way: 'south' },
  { key: 'ArrowUp', sign: '↑', way: 'north' },
  { key: 'ArrowRight', sign: '→', way: 'east' },
] as const satisfies readonly { key: string; sign: string; way: Way }[];

/** The picture goes back to the chart before the game begins to show how it is done. */
const LOOK_BACK = 0.9;
const NOTHING: readonly Mark[] = [];
const ORIGIN: Spot = { x: 0, y: 0 };

/** Find the place on the sea chart, and lower the sonar there. */
export default function Play({ level, choosePractice, solveTask, finishLevel, nextTask, newSeed }: GameProps) {
  const t = useWords(WORDS);
  const misses = useWords(MISSES);
  const calm = useReducedMotion() || !hasWebGL();
  const deal = (at: number, before?: Task) => tasksFor((count) => choosePractice(count), at, createRng(newSeed()), before);
  const [tasks, setTasks] = useState(() => deal(level));
  const [at, setAt] = useState(0);
  const task = tasks[at]!;
  const { kind, practice } = task;
  const [marker, setMarker] = useState<Spot | null>(null);
  /** Where the sonar has been lowered in this task. */
  const [lowered, setLowered] = useState<readonly Spot[]>([]);
  /** How far the game has come when it does the task itself. */
  const [moment, setMoment] = useState(0);

  const tries = useTries({
    reading: READING[kind],
    tell: (how) => {
      solveTask([{ problem: practice, how }]);
      if (how === 'alone' || how === 'helped') play('coins');
    },
  });
  const { phase, open, busy } = tries;
  const given = lowered.at(-1) ?? null;

  const moments = useMemo(() => showFor(task), [task]);
  const showing = phase === 'showing';
  const shown = showing ? moments[calm ? moments.length - 1 : moment]! : null;
  const arrived = showing && shown === moments.at(-1);
  const pace = (SHOW_SECONDS - LOOK_BACK) / moments.length;
  const forward = useEffectEvent(() => {
    setMoment(moment + 1);
    tone({ frequency: 520 + 40 * (moment % 8), duration: 0.12, volume: 0.05 });
  });
  useEffect(() => {
    if (!showing || calm || moment >= moments.length - 1) return;
    const timer = setTimeout(() => forward(), (moment === 0 ? LOOK_BACK + pace : pace) * 1000);
    return () => clearTimeout(timer);
  }, [showing, calm, moment, moments, pace]);

  const choose = (spot: Spot) => {
    if (!open) return;
    play('click');
    setMarker(spot);
  };
  const move = (way: Way) => {
    const from = marker ?? (kind === 'steps' ? spotAt(task, task.boat)! : ORIGIN);
    const to = walk(from, { way, count: 1 });
    const last = lastOf(task);
    choose({ x: Math.max(0, Math.min(last, to.x)), y: Math.max(0, Math.min(last, to.y)) });
  };
  const lower = () => {
    if (!open || !marker) return;
    setLowered([...lowered, marker]);
    setMarker(null);
    noise({ frequency: 180, duration: 0.9, volume: 0.12, sharpness: 1 });
    tries.answer(isFound(task, marker), calm ? 0 : SAIL + SCAN);
  };
  const next = () => tries.goOn(() => {
    const last = at + 1 === tasks.length;
    if (last) finishLevel();
    if (!nextTask()) return false;
    if (last) setTasks(deal(level + 1, task));
    setAt(last ? 0 : at + 1);
    setMarker(null);
    setLowered([]);
    setMoment(0);
    return true;
  });

  const onKey = useEffectEvent((event: KeyboardEvent) => {
    if (event.ctrlKey || event.metaKey || event.altKey || document.querySelector('dialog[open]')) return;
    const arrow = ARROWS.find(({ key }) => key === event.key);
    if (arrow) {
      event.preventDefault();
      move(arrow.way);
    } else if (event.key === 'Enter' && !event.repeat && !(event.target instanceof Element && event.target.closest('button, a'))) {
      // Without this the same press would go on to the next task, when the button for that takes the focus at once.
      event.preventDefault();
      lower();
    }
  });
  useEffect(() => {
    const listen = (event: KeyboardEvent) => onKey(event);
    document.addEventListener('keydown', listen);
    return () => document.removeEventListener('keydown', listen);
  }, []);

  const there = placeOf(kind, task.target);
  const found = phase === 'done' || arrived;
  const missed = useMemo(() => lowered.filter((spot, i) => !isFound(task, spot) && (i + 1 < lowered.length || !busy)), [lowered, busy, task]);
  const prints = useMemo((): Print[] => [
    ...tasks.slice(0, at).map(({ kind: of, target, wreck }) => ({ at: placeOf(of, target), wreck })),
    ...missed.filter((spot, i) => missed.findIndex((other) => same(other, spot)) === i).map((spot) => ({ at: placeOf(kind, spot), wreck: null })),
    ...(found ? [{ at: placeOf(kind, task.target), wreck: task.wreck }] : []),
  ], [tasks, at, missed, found, kind, task]);
  const marks = useMemo(() => (shown ? shown.marks : phase === 'helping' && given ? helpFor(task, given) : NOTHING), [shown, phase, given, task]);
  // Beside what it has found, so that the print is seen.
  const beside: Spot = { x: Math.min(task.size - 0.1, there.x + 0.45), y: Math.max(0.1, there.y - 0.45) };
  const boat = found ? beside : shown ? shown.boat : busy && given ? placeOf(kind, given) : task.boat;
  const sonar = arrived ? { id: 3, at: there, wreck: task.wreck } : given && { id: lowered.length, at: placeOf(kind, given), wreck: isFound(task, given) ? task.wreck : null };
  const finds = found ? [...tasks.slice(0, at), task] : tasks.slice(0, at);

  const help = t.help(task, given && isSwapped(task, given) ? given : null);
  const show = t.show(task);
  // The picture that helps is drawn on the chart itself. These are its words, which the panel has for a screen reader already.
  const line = (says: string) => <p className={styles.hint} aria-hidden="true">{says}</p>;
  return (
    <PlayArea
      foot={t.level(level, at + 1, tasks.length)}
      scene={(
        <Scene
          task={task}
          boat={boat}
          sails={showing ? Math.min(SAIL, pace * 1.4) : SAIL}
          marker={marker ?? (busy ? given : null)}
          marks={marks}
          prints={prints}
          onSpot={choose}
          compass={t.compass}
          lowered={sonar}
          looks={busy || phase === 'done'}
          calm={calm}
          label={`${t.chart(task)} ${t.finds(finds.map(({ wreck }) => wreck))}`.trim()}
        />
      )}
    >
      <TaskPanel
        tries={tries}
        question={t.task(task)}
        missed={misses.place}
        solved={t.found(task.wreck)}
        spoken={t.spoken}
        lesson={{ help: { picture: line(help), says: t.spoken(help) }, show: { picture: line(show), says: show } }}
        onNext={next}
      >
        <div className={styles.controls} role="group" aria-label={t.move}>
          {ARROWS.map(({ way, sign }) => (
            <Button key={way} aria-label={t.ways[way]} disabled={!open} onClick={() => move(way)}><span className={styles.arrow}>{sign}</span></Button>
          ))}
          <Button look="primary" aria-label={t.lowerSonar} disabled={!open || !marker} onClick={lower}>{t.lower}</Button>
        </div>
        <output className="visually-hidden">{marker && t.marker(task, marker)}</output>
      </TaskPanel>
    </PlayArea>
  );
}
