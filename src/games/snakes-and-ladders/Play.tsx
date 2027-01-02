import { useEffect, useEffectEvent, useMemo, useRef, useState } from 'react';
import type { GameProps } from '../contract';
import { MISSES } from '../misses';
import { TaskPanel } from '../TaskPanel';
import { useTries } from '../tries';
import { useWords } from '../../language/useLanguage';
import { createRng } from '../../maths';
import type { How } from '../../maths';
import { hasWebGL } from '../../three';
import { Button, noise, play, PlayArea, ReadAloud, tone, useReducedMotion } from '../../ui';
import { helpLines, showLines } from './lesson';
import type { Lines } from './lesson';
import { REVS, seconds } from './motion';
import type { Drive } from './motion';
import { canMultiply, drawLoad, endOf, keyOf, landsAt, makeBoard, openNumbers, problemsIn, rivalNow, rivalUse, showsAt, usesFrom, wayOf } from './rules';
import type { Board, Load, Use } from './rules';
import { Scene } from './Scene';
import type { Move } from './Scene';
import { WORDS } from './words';
import type { Player } from './words';
import styles from './Play.module.css';

/** Milliseconds the other one looks at its crates, so that they can be read. */
const THINKS = 1100;
/** Seconds the quickest thoughtful player needs to choose two signs, place the flag and press. With the help there is only the flag. */
const READING = [6, 4] as const;
/** How the crates are used. Null is not chosen yet. */
type Chosen = { readonly [K in keyof Use]: Use[K] | null };
const NOTHING: Chosen = { first: null, second: null };
const SIGNS = { first: ['+', '−'], second: ['+', '−', '×'] } as const;

interface Turn {
  /** From 0, and both players together when there are two. */
  number: number;
  who: Player;
  load: Load;
}

interface Match {
  seed: string;
  board: Board;
  turn: Turn;
  at: readonly [number, number];
  /** The crates of each player the last time, as `keyOf` gives them. */
  last: readonly [number, number];
}

const linkAt = (board: Board, square: number) => board.links.find(({ from }) => from === square);

function sounds(drive: Drive, calm: boolean): void {
  const long = seconds(drive);
  tone({ frequency: 90, to: 130, duration: Math.max(0.2, long - 0.3), shape: 'sawtooth', volume: 0.035 });
  if (drive.link) noise({ frequency: drive.link.to > drive.way.end ? 1400 : 500, delay: calm ? 0 : long - 1.2, duration: 0.8, volume: 0.12 });
}

/** What is written beside the picture on the board. */
const Written = ({ lines }: Lines) => <p className={styles.written} aria-hidden="true">{lines.map((line) => <span key={line}>{line}</span>)}</p>;

/** Two crawlers race up the side of a ship. Choose plus or minus for each crate, and put the flag on the square they lead to. */
export default function Play({ level, chooseProblems, solveTask, finishLevel, nextTask, newSeed }: GameProps) {
  const t = useWords(WORDS);
  const misses = useWords(MISSES);
  const flat = !hasWebGL();
  const calm = useReducedMotion() || flat;

  const deal = (at: number): Match => {
    const seed = newSeed();
    const board = makeBoard(openNumbers(chooseProblems), showsAt(at), createRng(seed));
    return { seed, board, at: [1, 1], last: [0, 0], turn: { number: 0, who: 0, load: drawLoad(board, 1, { turn: 0 }, createRng(`${seed} 0`)) } };
  };
  const [match, setMatch] = useState(() => deal(level));
  const { seed, board, turn, at } = match;
  const { who, load } = turn;
  /** Two players, or one against the computer. Null until it is chosen. */
  const [two, setTwo] = useState<boolean | null>(null);
  /** How the turns of the player have ended in this match. */
  const [ended, setEnded] = useState<readonly How[]>([]);
  const [use, setUse] = useState(NOTHING);
  /** The flag, and the try it was placed in: after a miss it is taken down. */
  const [placed, setPlaced] = useState<{ square: number; missed: number; typed: boolean } | null>(null);
  const [drive, setDrive] = useState<Move | null>(null);
  const [revs, setRevs] = useState(0);
  /** What the computer does: it looks at its crates, and then it drives. */
  const [rival, setRival] = useState<{ load: Load; move: Move | null } | null>(null);
  const steps = useRef<HTMLDivElement>(null);
  /** The flag was moved with a key, so that Enter should be the next step, and not the sign once more. */
  const keyed = useRef(false);

  const from = at[who];
  const way = useMemo(() => (use.first && use.second ? wayOf(board, from, load, use as Use) : null), [board, from, load, use]);
  const winner = at[0] === board.size ? 0 : at[1] === board.size ? 1 : null;

  const tries = useTries({
    reading: READING[placed?.missed ? 1 : 0],
    ready: two !== null && winner === null && rival === null,
    tell: (how) => {
      if (who === 0) setEnded((before) => [...before, how]);
      // The memory and the money belong to the player of this device, who is yellow.
      if (who !== 0 || !way) return;
      solveTask(problemsIn(way).map((problem) => ({ problem, how })));
      if (how === 'alone' || how === 'helped') play('coins');
    },
  });
  const { phase, open, missed } = tries;
  const showing = phase === 'showing';
  const link = way ? linkAt(board, way.end) : undefined;
  const locked = showing && link && link.to > link.from ? link : undefined;
  // After the last miss it drives by itself, and a ladder stays locked. A snake always works.
  const shown = useMemo((): Move | null => (showing && way ? { id: turn.number * 2 + 1, who, way, link: locked ? undefined : link, slow: true } : null), [showing, way, turn.number, who, locked, link]);
  const move = rival?.move ?? drive ?? shown;
  useEffect(() => {
    if (shown) sounds(shown, calm);
  }, [shown, calm]);

  const help = phase === 'helping' ? way : null;
  const flag = placed?.missed === missed && !showing ? placed.square : null;
  const ready = open && way !== null && flag !== null;

  /** The next turn: of the other player, or the computer first and then the same one again. */
  const pass = (now: Match, two: boolean) => {
    const number = now.turn.number + 1;
    const next = (two ? number % 2 : 0) as Player;
    const last = now.turn.who === 0 ? [keyOf(now.turn.load), now.last[1]] as const : [now.last[0], keyOf(now.turn.load)] as const;
    const made = drawLoad(board, now.at[next], { turn: two ? Math.floor(number / 2) : number, last: last[next] }, createRng(`${seed} ${number}`));
    setMatch({ ...now, last, turn: { number, who: next, load: made } });
    setUse(NOTHING);
    setPlaced(null);
    setDrive(null);
  };

  const next = () => tries.goOn(() => {
    if (!way) return false;
    const end = landsAt(board, way.end, showing);
    const now: Match = { ...match, at: who === 0 ? [end, at[1]] : [at[0], end] };
    if (end === board.size) return again(who);
    pass(now, two === true);
    if (!two) {
      const number = turn.number;
      const luck = rivalNow(board, now.at, ended).luck;
      setRival({ load: drawLoad(board, at[1], { turn: number, last: match.last[1], luck }, createRng(`${seed} blue ${number}`)), move: null });
    }
    return true;
  });

  /** A new match, when the host does not take over. */
  const again = (won: Player): boolean => {
    const finished = two || won === 0;
    if (finished) finishLevel();
    if (!nextTask()) return false;
    setMatch(deal(finished ? level + 1 : level));
    setTwo(null);
    setEnded([]);
    setUse(NOTHING);
    setPlaced(null);
    setDrive(null);
    return true;
  };
  /** The button to go on is pressed once, also when the host takes over. */
  const gone = useRef(false);
  const lost = () => {
    if (gone.current) return;
    gone.current = true;
    if (again(1)) gone.current = false;
  };

  const rivalGoes = useEffectEvent(() => {
    if (!rival) return;
    if (!rival.move) {
      const number = turn.number - 1;
      const chosen = rivalUse(board, at[1], rival.load, rivalNow(board, at, ended).care, createRng(`${seed} looks ${number}`));
      const taken = wayOf(board, at[1], rival.load, chosen)!;
      const made: Move = { id: number * 2 + 2, who: 1, way: taken, link: linkAt(board, taken.end) };
      sounds(made, calm);
      setRival({ ...rival, move: made });
      return;
    }
    const end = landsAt(board, rival.move.way.end);
    play(end === board.size ? 'clank' : 'click');
    setMatch({ ...match, at: [at[0], end], last: [match.last[0], keyOf(rival.load)] });
    setRival(null);
  });
  useEffect(() => {
    if (!rival) return;
    // Without motion the line still has to be read.
    const wait = rival.move ? Math.max(calm && !flat ? 1.5 : 0, calm ? 0 : seconds(rival.move)) * 1000 : flat ? 0 : THINKS;
    const timer = setTimeout(() => rivalGoes(), wait);
    return () => clearTimeout(timer);
  }, [rival, calm, flat]);

  const go = () => {
    if (!ready) return;
    if (flag !== way.end) {
      setRevs(revs + 1);
      tone({ frequency: 70, to: 150, duration: REVS / 2, shape: 'sawtooth', volume: 0.05 });
      tone({ frequency: 70, to: 120, delay: REVS / 2, duration: REVS / 2, shape: 'sawtooth', volume: 0.05 });
      tries.answer(false, calm ? 0 : REVS);
      return;
    }
    const made: Move = { id: turn.number * 2 + 1, who, way, link };
    setDrive(made);
    setPlaced(null);
    play('clank');
    sounds(made, calm);
    tries.answer(true, calm ? 0 : seconds(made));
  };

  /** Steps of the keys are counted from where the flag is, or from where the help stopped. */
  const start = flag ?? help?.stops[help.known] ?? from;
  const put = (square: number, typed = false) => {
    if (!open || square < 1 || square > board.size || square === flag) return;
    play('click');
    setPlaced({ square, missed, typed });
  };
  const uses = useMemo(() => usesFrom(board, from, load), [board, from, load]);
  /** The first crate can have any sign that leads somewhere, and the second what goes with it. */
  const fits = (which: keyof Use, mark: Use['second']): boolean =>
    uses.some((one) => one[which] === mark && (which === 'first' || use.first === null || one.first === use.first));
  const choose = (which: keyof Use, mark: Use['second']) => {
    if (!open || missed > 0 || !fits(which, mark)) return;
    play('click');
    const chosen = { ...use, [which]: mark } as Chosen;
    setUse(chosen.first && chosen.second && endOf(board, from, load, chosen as Use) === 0 ? { ...NOTHING, [which]: mark } : chosen);
  };
  /** A sign from the keyboard is for the first crate that has none, and begins again when both have one. */
  const typeSign = (mark: Use['second']) => choose(use.first === null || use.second !== null ? 'first' : 'second', mark);

  const onKey = useEffectEvent((event: KeyboardEvent) => {
    if (!open || event.ctrlKey || event.metaKey || event.altKey || document.querySelector('dialog[open]')) return;
    const { key } = event;
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: 10, ArrowDown: -10 }[key];
    if (step) put(start + step);
    else if (/^\d$/.test(key)) {
      const longer = placed?.typed && flag !== null ? flag * 10 + Number(key) : Number(key);
      put(longer <= board.size ? longer : Number(key), true);
    } else if (key === '+') typeSign('+');
    else if (key === '-' || key === '−') typeSign('−');
    else if (key === '*' || key === '×') choose('second', '×');
    else if (key === 'Enter' && !event.repeat && !(event.target as Element).closest?.('button, a')) go();
    else return;
    event.preventDefault();
    keyed.current = true;
  });
  useEffect(() => {
    const listen = (event: KeyboardEvent) => onKey(event);
    document.addEventListener('keydown', listen);
    return () => document.removeEventListener('keydown', listen);
  }, []);

  useEffect(() => {
    if (ready && keyed.current) steps.current?.querySelector<HTMLElement>(':scope > button')?.focus({ preventScroll: true });
    keyed.current = false;
  }, [ready, flag]);

  const scene = (
    <Scene board={board} at={at} who={who} move={move} revs={revs} flag={flag} help={help} locked={locked?.from ?? null} open={open} onSquare={put} label={t.scene(board.size, at)} />
  );
  const foot = t.level(level, two ? who : null);

  if (two === null || winner !== null) {
    const line = winner === null ? t.first(board.size) : t.won(winner, two === true);
    return (
      <PlayArea foot={foot} scene={scene}>
        <div className={styles.line}><p role="status">{line}</p><ReadAloud text={line} /></div>
        {winner === null ? (
          <div className={styles.actions}>
            <Button look="primary" onClick={() => { play('clank'); setTwo(false); }}>{t.against}</Button>
            <Button onClick={() => { play('clank'); setTwo(true); }}>{t.players}</Button>
          </div>
        ) : <Button look="primary" onClick={lost} autoFocus>{t.next}</Button>}
      </PlayArea>
    );
  }

  const speaker = two ? who : null;
  const question = rival ? (rival.move ? t.told(1, rival.move.way, rival.move.link) : t.computer(rival.load)) : t.ask(speaker, way !== null, canMultiply(board, load), flag !== null);
  const won = way?.end === board.size;
  const helped = way ? helpLines(way, t) : { lines: [], says: '' };
  const done = way ? showLines(way, link, t) : helped;
  const ownLoad = rival ? rival.load : load;
  const ownFrom = rival ? rival.move?.way.from ?? at[1] : from;
  const ownUse: Chosen = rival ? rival.move?.way.use ?? NOTHING : use;
  const stepKey = (by: -1 | 1 | 10 | -10, path: string) => (
    <Button aria-label={t.steps[by]} disabled={!open || start + by < 1 || start + by > board.size} onClick={() => put(start + by)}>
      <svg className={styles.arrow} viewBox="0 0 24 24" aria-hidden="true"><path d={path} /></svg>
    </Button>
  );

  return (
    <PlayArea foot={foot} scene={scene}>
      <TaskPanel
        tries={tries}
        question={question}
        missed={misses.place}
        solved={way ? `${t.told(speaker, way, link)}${won ? ` ${t.won(who, two)}` : ''}` : ''}
        spoken={t.spoken}
        lesson={{ help: { picture: <Written {...helped} />, says: helped.says }, show: { picture: <Written {...done} />, says: done.says } }}
        onNext={next}
      >
        <div className={styles.sum} data-player={rival ? 1 : who}>
          <output className={styles.from} aria-label={t.stands(ownFrom)}>{ownFrom}</output>
          {(['first', 'second'] as const).map((which, i) => (
            <div key={which} className={styles.part} role="group" aria-label={t.crate(ownLoad[i]!)}>
              {SIGNS[which].map((mark) => (mark !== '×' || canMultiply(board, ownLoad)) && (
                <Button key={mark} aria-label={`${t.sign[mark]} ${ownLoad[i]!}`} aria-pressed={ownUse[which] === mark} disabled={!open || missed > 0 || !fits(which, mark)} onClick={() => choose(which, mark)}>{mark}</Button>
              ))}
              <span key={`${turn.number} ${rival !== null}`} className={styles.crate}>{ownLoad[i]}</span>
            </div>
          ))}
        </div>
        <div ref={steps} className={styles.steps}>
          <div role="group" aria-label={t.flag}>
            {stepKey(-1, 'M14.5 5 7.5 12l7 7')}
            {stepKey(1, 'm9.5 5 7 7-7 7')}
            {stepKey(-10, 'm5 9.5 7 7 7-7')}
            {stepKey(10, 'm5 14.5 7-7 7 7')}
          </div>
          <Button look="primary" disabled={!ready} onClick={go}>{t.drive}</Button>
        </div>
        <span className="visually-hidden" aria-live="polite">{flag !== null && t.flagOn(flag)}</span>
      </TaskPanel>
    </PlayArea>
  );
}
