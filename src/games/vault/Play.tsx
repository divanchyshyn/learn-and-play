import { useEffect, useEffectEvent, useState } from 'react';
import type { GameProps } from '../contract';
import { useWords } from '../../language/useLanguage';
import { createRng } from '../../maths';
import { Button, noise, play, PlayArea, ReadAloud, tone } from '../../ui';
import { check, vaultsFor, VAULTS_PER_LEVEL } from './rules';
import type { Vault } from './rules';
import { Scene } from './Scene';
import { LETTERS, WORDS } from './words';
import styles from './Play.module.css';

const closed = (vault: Vault): number[] => vault.code.map(() => 0);

/** Find the one code that all the clues are true for. */
export default function Play({ level, chooseProblems, solveTask, finishLevel, nextTask, newSeed }: GameProps) {
  const t = useWords(WORDS);
  const deal = (at: number) => vaultsFor(chooseProblems, at, createRng(newSeed()));
  const [vaults, setVaults] = useState(() => deal(level));
  const [at, setAt] = useState(0);
  const vault = vaults[at]!;
  const [code, setCode] = useState<readonly number[]>(() => closed(vault));
  /** The dial the next digit from the keyboard goes to. */
  const [dial, setDial] = useState(0);
  const [met, setMet] = useState<readonly boolean[] | null>(null);
  const [tries, setTries] = useState(0);

  const open = met !== null && met.every(Boolean);

  const turn = (place: number, digit: number) => {
    if (open) return;
    noise({ frequency: 1900, duration: 0.03, volume: 0.25 });
    setCode(code.map((old, i) => (i === place ? (digit + 10) % 10 : old)));
    setMet(null);
  };
  const attempt = () => {
    if (open || met) return;
    const lit = check(vault, code);
    setMet(lit);
    setTries(tries + 1);
    setDial(0);
    if (!lit.every(Boolean)) {
      play('missed');
      return;
    }
    play('clank');
    tone({ frequency: 70, to: 55, delay: 0.7, duration: 1.4, shape: 'triangle', volume: 0.15 });
    play('solved');
    solveTask(vault.problems.map((problem) => ({ problem, how: tries === 0 ? 'alone' : 'helped' })));
  };
  const next = () => {
    let following = vaults[at + 1];
    if (!following) finishLevel();
    if (!nextTask()) return;
    if (following) setAt(at + 1);
    else {
      const dealt = deal(level + 1);
      following = dealt[0]!;
      setVaults(dealt);
      setAt(0);
    }
    setCode(closed(following));
    setDial(0);
    setMet(null);
    setTries(0);
  };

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

  const says = met ? t.result(met, vault, code) : t.task;
  return (
    <PlayArea
      foot={t.level(level, at + 1, VAULTS_PER_LEVEL)}
      scene={<Scene code={code} met={met} lamps={vault.clues.length} open={open} onTurn={(place) => turn(place, code[place]! + 1)} label={t.scene(code)} />}
    >
      <div className={styles.line}>
        <p role="status">{says}</p>
        <ReadAloud text={open ? says : `${says} ${vault.clues.map(t.clueSpoken).join(' ')}`} />
      </div>
      <ul className={styles.clues} aria-label={t.clues}>
        {vault.clues.map((clue, i) => (
          <li key={i} className={styles.clue}>
            <span className={styles.lamp} data-lit={met?.[i] ?? false} role="img" aria-label={met ? (met[i] ? t.lit : t.dark) : t.untried} />
            {t.clue(clue)}
          </li>
        ))}
      </ul>
      {open ? (
        <Button look="primary" onClick={next} autoFocus>{t.next}</Button>
      ) : (
        <div className={styles.lock}>
          <div className={styles.dials}>
            {code.map((digit, i) => (
              <div key={i} className={styles.dial} role="group" aria-label={t.dial(LETTERS[i]!)} data-next={i === dial}>
                <Button aria-label={t.up} onClick={() => turn(i, digit + 1)}>▲</Button>
                <span className={styles.shown}><small>{LETTERS[i]}</small><output>{digit}</output></span>
                <Button aria-label={t.down} onClick={() => turn(i, digit - 1)}>▼</Button>
              </div>
            ))}
          </div>
          <Button look="primary" disabled={met !== null} onClick={attempt}>{t.open}</Button>
        </div>
      )}
    </PlayArea>
  );
}
