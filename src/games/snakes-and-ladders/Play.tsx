import { useEffect, useEffectEvent, useState } from 'react';
import type { GameProps } from '../contract';
import { createRng } from '../../maths';
import { hasWebGL } from '../../three';
import { Button, Keypad, noise, play, PlayArea, ReadAloud, tone, useReducedMotion } from '../../ui';
import { seconds } from './motion';
import { canMultiply, landsAt, makeBoard, openNumbers, opponentUse, problemsIn, roll, wayOf } from './rules';
import type { Use } from './rules';
import { Scene } from './Scene';
import type { Move } from './Scene';
import { ask, marks, missed, NAMES, spoken, told, won } from './words';
import type { Player } from './words';
import styles from './Play.module.css';

const NOTHING: Use = { first: '', second: '' };
/** Milliseconds the other one looks at its dice, so that they can be read. */
const THINKS = 1100;

/** Two crawlers race up the side of a ship. Choose how the dice are used, and press the square they lead to. */
export default function Play({ level, chooseProblems, solveTask, finishLevel, newSeed }: GameProps) {
  const flat = !hasWebGL();
  const calm = useReducedMotion() || flat;
  const deal = () => {
    const seed = newSeed();
    return { seed, board: makeBoard(openNumbers(chooseProblems), createRng(seed)) };
  };
  const [{ seed, board }, setMatch] = useState(deal);
  /** Two players, or one against the computer. Null until it is chosen. */
  const [two, setTwo] = useState<boolean | null>(null);
  const [turn, setTurn] = useState(0);
  const [at, setAt] = useState<readonly [number, number]>([1, 1]);
  const [use, setUse] = useState<Use>(NOTHING);
  const [move, setMove] = useState<Move | null>(null);
  const [wrong, setWrong] = useState<number | null>(null);
  const [helped, setHelped] = useState(false);
  const [shows, setShows] = useState(false);
  const [typed, setTyped] = useState<number | null>(null);
  /** It was marked on the board, where one more press chooses it. */
  const [pressed, setPressed] = useState(false);
  const [last, setLast] = useState('');

  const who = (turn % 2) as Player;
  const dice = roll(board, createRng(`${seed} ${turn}`));
  const from = at[who];
  const way = wayOf(board, from, dice, use);
  const chosen = use.first !== '' || use.second !== '';
  const winner = at[0] === board.size ? 0 : at[1] === board.size ? 1 : null;
  const machine = two === false && who === 1;
  const mine = two !== null && winner === null && !machine && move === null;

  const clear = () => {
    setUse(NOTHING);
    setWrong(null);
    setHelped(false);
    setShows(false);
    setTyped(null);
    setPressed(false);
  };

  const go = (taken: NonNullable<typeof way>) => {
    const end = taken.stops.at(-1)!;
    const link = board.links.find((candidate) => candidate.from === end);
    const made = { id: turn + 1, who, way: taken, link };
    setMove(made);
    setLast(told(who, taken, link));
    tone({ frequency: 90, to: 130, duration: Math.max(0.2, seconds(taken, link) - 0.3), shape: 'sawtooth', volume: 0.035 });
    if (link) noise({ frequency: link.to > end ? 1400 : 500, delay: calm ? 0 : seconds(taken, link) - 1.2, duration: 0.8, volume: 0.12 });
  };

  const arrive = useEffectEvent(() => {
    if (!move) return;
    const end = landsAt(board, move.way.stops.at(-1)!);
    setAt(move.who === 0 ? [end, at[1]] : [at[0], end]);
    setMove(null);
    // The memory and the money belong to the player of this device, who is yellow.
    if (move.who === 0) solveTask(problemsIn(move.way).map((problem) => ({ problem, firstTry: !helped })));
    clear();
    if (end === board.size) play('solved');
    else {
      play('click');
      setTurn(turn + 1);
    }
  });
  const id = move?.id;
  useEffect(() => {
    if (!move) return;
    const wait = setTimeout(() => arrive(), calm ? 0 : seconds(move.way, move.link) * 1000);
    return () => clearTimeout(wait);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- one timer for each move
  }, [id, calm]);

  const answer = useEffectEvent(() => {
    const picked = opponentUse(board, from, dice, Math.min(0.85, 0.3 + level * 0.05), createRng(`${seed} blue ${turn}`));
    setUse(picked);
    go(wayOf(board, from, dice, picked)!);
  });
  const waits = machine && winner === null && move === null;
  useEffect(() => {
    if (!waits) return;
    const wait = setTimeout(() => answer(), flat ? 0 : THINKS);
    return () => clearTimeout(wait);
  }, [waits, turn, flat]);

  const press = (square: number) => {
    if (!mine || !way) return;
    setTyped(null);
    setPressed(false);
    if (square === way.stops.at(-1)) {
      play('clank');
      setWrong(null);
      setShows(false);
      go(way);
    } else {
      play('missed');
      setWrong(square);
      setHelped(true);
      setShows(true);
    }
  };

  /** A finger covers more than a small square, so there it takes two presses. */
  const touch = (square: number, small: boolean) => {
    if (!mine || !way) return;
    if (!small || (pressed && square === typed)) {
      press(square);
      return;
    }
    play('click');
    setTyped(square);
    setPressed(true);
    setWrong(null);
  };

  const choose = (next: Use) => {
    play('click');
    setUse(next);
    setWrong(null);
    setShows(false);
    setTyped(null);
    setPressed(false);
  };

  // With 3D there is no number pad, but the number can still be typed.
  const onKey = useEffectEvent((event: KeyboardEvent) => {
    if (flat || !mine || !way || event.ctrlKey || event.metaKey || event.altKey || document.querySelector('dialog[open]')) return;
    setPressed(false);
    if (/^\d$/.test(event.key)) setTyped((now) => ((now ?? 0) * 10 + Number(event.key)) % 1000);
    else if (event.key === 'Backspace') setTyped((now) => (now === null || now < 10 ? null : Math.floor(now / 10)));
    else if (event.key === 'Enter' && typed !== null) press(typed);
    else return;
    event.preventDefault();
  });
  useEffect(() => {
    const listen = (event: KeyboardEvent) => onKey(event);
    document.addEventListener('keydown', listen);
    return () => document.removeEventListener('keydown', listen);
  }, []);

  const start = (players: boolean) => {
    play('clank');
    setTwo(players);
  };
  const next = () => {
    if (two || winner === 0) finishLevel();
    setMatch(deal());
    setTwo(null);
    setTurn(0);
    setAt([1, 1]);
    setLast('');
    clear();
  };

  const question = two === null ? `Først til ${board.size} vinner.`
    : winner !== null ? won(winner, two)
    // What the last move was says enough while it is made.
    : move ? ''
    : machine ? `Blå kaster ${dice.join(' og ')}.`
    : pressed && typed !== null ? marks(typed)
    : wrong !== null && way ? missed(wrong, way)
    : chosen && !way ? 'Da havner du utenfor brettet. Velg noe annet.'
    : ask(who, two, way);

  const sign = (which: 'first' | 'second', mark: '+' | '−' | '×', name: string) => {
    const on = use[which] === mark;
    const flip = (): Use => {
      if (on) return { ...use, [which]: '' };
      // To multiply, the first die needs a sign too: it says which way the jumps go.
      if (mark === '×') return { first: use.first || '+', second: '×' };
      return { ...use, [which]: mark };
    };
    return (
      <Button key={mark} look={on ? 'primary' : 'plain'} aria-label={name} aria-pressed={on} disabled={!mine} onClick={() => {
        const flipped = flip();
        choose(flipped.second === '×' && flipped.first === '' ? { ...flipped, second: '' } : flipped);
      }}>
        {mark}
      </Button>
    );
  };

  return (
    <PlayArea foot={`Nivå ${level}${two ? `, ${NAMES[who].toLowerCase()} sin tur` : ''}`} scene={<Scene board={board} at={at} who={who} move={move} shown={shows ? way : null} marked={pressed ? typed : null} onSquare={touch} label={`Et brett med ${board.size} ruter på siden av et skip. Gul står på ${at[0]}, blå på ${at[1]}.`} />}>
      <div className={styles.line}>
        <p>
          {last && <span className={styles.last}>{last}</span>}{last && question && <br />}
          <span role="status">{question}</span>
        </p>
        <ReadAloud text={spoken(`${last} ${question}`)} />
      </div>
      {two === null ? (
        <div className={styles.actions}>
          <Button look="primary" onClick={() => start(false)}>Mot maskinen</Button>
          <Button onClick={() => start(true)}>To spillere</Button>
        </div>
      ) : winner !== null ? (
        <Button look="primary" onClick={next} autoFocus>Neste</Button>
      ) : (
        <>
          <div className={styles.dice} data-player={who}>
            <div className={styles.die} role="group" aria-label={`Terning ${dice[0]}`}>
              <span key={turn} className={styles.face}>{dice[0]}</span>
              {sign('first', '+', `Pluss ${dice[0]}`)}
              {sign('first', '−', `Minus ${dice[0]}`)}
            </div>
            <div className={styles.die} role="group" aria-label={`Terning ${dice[1]}`}>
              <span key={turn} className={styles.face}>{dice[1]}</span>
              {sign('second', '+', `Pluss ${dice[1]}`)}
              {sign('second', '−', `Minus ${dice[1]}`)}
              {canMultiply(board, dice) && sign('second', '×', `Ganger ${dice[1]}`)}
            </div>
          </div>
          <output className={styles.sum} aria-label="Regnestykke">{way ? `${way.text} = ${move ? move.way.stops.at(-1) : typed ?? '?'}` : from}</output>
          {flat && !machine && <Keypad value={typed} onChange={setTyped} onSubmit={press} maxDigits={3} showValue={false} disabled={!way} />}
          <div className={styles.actions}>
            <Button disabled={!mine || !way || shows} onClick={() => {
              setShows(true);
              setHelped(true);
            }}>
              Hjelp
            </Button>
          </div>
        </>
      )}
    </PlayArea>
  );
}
