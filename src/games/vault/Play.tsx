import { useEffect, useEffectEvent, useMemo, useState } from 'react';
import type { GameProps } from '../contract';
import { MISSES } from '../misses';
import { TaskPanel } from '../TaskPanel';
import { SHOW_SECONDS, useTries } from '../tries';
import { useWords } from '../../language/useLanguage';
import { createRng } from '../../maths';
import { hasWebGL } from '../../three';
import { Button, noise, play, PlayArea, tone, useReducedMotion } from '../../ui';
import { Help, Walk } from './Board';
import { check, helpClue, TRIES, vaultsFor, VAULTS_PER_LEVEL, walk } from './rules';
import type { Vault } from './rules';
import { Scene } from './Scene';
import { LETTERS, WORDS } from './words';
import styles from './Play.module.css';

/**
 * Seconds to read two to four short clues and turn two or three dials: about two for each clue, and two for the dials, which
 * is the quickest that somebody who thinks can do it. A wrong code that comes sooner is a click.
 */
const READING = 6;

const closed = (vault: Vault): number[] => vault.code.map(() => 0);

/** Find the one code that all the clues are true for. */
export default function Play({ level, chooseProblems, solveTask, finishLevel, nextTask, newSeed }: GameProps) {
  const t = useWords(WORDS);
  const misses = useWords(MISSES);
  const calm = useReducedMotion() || !hasWebGL();
  const deal = (at: number, last = '') => vaultsFor(chooseProblems, at, createRng(newSeed()), VAULTS_PER_LEVEL, last);
  const [vaults, setVaults] = useState(() => deal(level));
  const [at, setAt] = useState(0);
  const vault = vaults[at]!;
  const [code, setCode] = useState<readonly number[]>(() => closed(vault));
  /** The dial the next digit from the keyboard goes to. */
  const [dial, setDial] = useState(0);
  /** The last code that was tried: the lamps tell about it. */
  const [tried, setTried] = useState<readonly number[] | null>(null);
  /** How many clues the game has gone through, when it does it itself. */
  const [used, setUsed] = useState(0);

  const tries = useTries({
    reading: READING,
    tries: TRIES,
    tell: (how) => {
      solveTask(vault.problems.map((problem) => ({ problem, how })));
      if (how === 'alone' || how === 'helped') play('coins');
    },
  });

  const steps = useMemo(() => walk(vault), [vault]);
  const showing = tries.phase === 'showing';
  const walked = showing && calm ? steps.length : used;
  const found = showing && walked === steps.length;
  const open = tries.phase === 'done' || found;

  useEffect(() => {
    if (!showing || calm || used >= steps.length) return;
    const wait = setTimeout(() => {
      setUsed(used + 1);
      noise({ frequency: 1500, duration: 0.05, volume: 0.2 });
    }, (SHOW_SECONDS * 1000) / (steps.length + 1));
    return () => clearTimeout(wait);
  }, [showing, calm, used, steps]);

  // The door opens, and the sound of it.
  const opened = useEffectEvent(() => {
    play('clank');
    tone({ frequency: 70, to: 55, delay: 0.7, duration: 1.4, shape: 'triangle', volume: 0.15 });
  });
  useEffect(() => {
    if (open) opened();
  }, [open]);

  const shown = found ? vault.code : code;
  const met = tried && check(vault, tried);
  /** Clues are lit one after the other while the game goes through them. */
  const lit = showing ? vault.clues.map((_, i) => found || steps.slice(0, walked).some(({ clue }) => clue === i)) : met;

  const turn = (place: number, digit: number) => {
    if (!tries.open) return;
    noise({ frequency: 1900, duration: 0.03, volume: 0.25 });
    setCode(code.map((old, i) => (i === place ? (digit + 10) % 10 : old)));
  };
  /** The same code again would only use up a try. */
  const again = tried !== null && tried.join() === code.join();
  const attempt = () => {
    if (!tries.open || again) return;
    setTried(code);
    setDial(0);
    tries.answer(check(vault, code).every(Boolean));
  };
  const next = () => tries.goOn(() => {
    let following = vaults[at + 1];
    if (!following) finishLevel();
    if (!nextTask()) return false;
    if (following) setAt(at + 1);
    else {
      const dealt = deal(level + 1, vault.code.join());
      following = dealt[0]!;
      setVaults(dealt);
      setAt(0);
    }
    setCode(closed(following));
    setDial(0);
    setTried(null);
    setUsed(0);
    return true;
  });

  const onKey = useEffectEvent((event: KeyboardEvent) => {
    if (event.ctrlKey || event.metaKey || event.altKey || document.querySelector('dialog[open]')) return;
    if (/^\d$/.test(event.key)) {
      turn(dial, Number(event.key));
      setDial((dial + 1) % code.length);
    } else if (event.key === 'Enter' && !event.repeat && !(event.target instanceof Element && event.target.closest('button, a'))) {
      // Otherwise the same press goes on to the button that comes when the door opens.
      event.preventDefault();
      attempt();
    }
  });
  useEffect(() => {
    const listen = (event: KeyboardEvent) => onKey(event);
    document.addEventListener('keydown', listen);
    return () => document.removeEventListener('keydown', listen);
  }, []);

  const count = (met ?? []).filter(Boolean).length;
  const helpAt = tries.missed >= 2 && tried ? helpClue(vault, tried) : -1;
  const helped = helpAt < 0 ? null : vault.clues[helpAt]!;
  const helpSays = `${t.lamps(count, vault.clues.length)}${helped ? ` ${t.boardSays(t.clueSpoken(helped))}` : ''}`;
  const walkSays = t.walkSays(vault.code.join(''));
  const lesson = {
    // The lamps are the help after the first miss. After the second the board comes too.
    help: { picture: helped && <Help vault={vault} clue={helped} says={helpSays} />, says: helpSays },
    show: { picture: <Walk vault={vault} steps={steps} at={walked} says={walkSays} />, says: walkSays },
  };

  return (
    <PlayArea
      foot={t.level(level, at + 1, VAULTS_PER_LEVEL)}
      scene={<Scene code={shown} met={lit} lamps={vault.clues.length} open={open} onTurn={(place) => turn(place, code[place]! + 1)} label={t.scene(shown)} />}
    >
      <ul className={styles.clues} aria-label={t.clues}>
        {vault.clues.map((clue, i) => (
          <li key={i} className={styles.clue}>
            <span className={styles.lamp} data-lit={lit?.[i] ?? false} role="img" aria-label={lit ? (lit[i] ? t.lit : t.dark) : t.untried} />
            {t.clue(clue)}
          </li>
        ))}
      </ul>
      <TaskPanel
        tries={tries}
        question={t.task}
        missed={misses.fits}
        solved={t.solved(vault.code.join(''))}
        spoken={(line) => (line === t.task ? `${line} ${vault.clues.map(t.clueSpoken).join(' ')}` : line)}
        lesson={lesson}
        onNext={next}
      >
        <div className={styles.lock}>
          {code.map((digit, i) => (
            <div key={i} className={styles.dial} role="group" aria-label={t.dial(LETTERS[i]!)} data-next={i === dial}>
              <Button aria-label={t.up} disabled={!tries.open} onClick={() => turn(i, digit + 1)}>▲</Button>
              <span className={styles.shown}><small>{LETTERS[i]}</small><output>{digit}</output></span>
              <Button aria-label={t.down} disabled={!tries.open} onClick={() => turn(i, digit - 1)}>▼</Button>
            </div>
          ))}
          <Button look="primary" disabled={!tries.open || again} onClick={attempt}>{t.open}</Button>
        </div>
      </TaskPanel>
    </PlayArea>
  );
}
