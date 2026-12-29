import { useEffect, useEffectEvent, useState } from 'react';
import type { GameProps } from '../contract';
import { useWords } from '../../language/useLanguage';
import { createRng } from '../../maths';
import { Button, MathsHint, noise, play, PlayArea, ReadAloud, tone } from '../../ui';
import { check, helpWith, vaultsFor, VAULTS_PER_LEVEL } from './rules';
import type { Vault } from './rules';
import { Scene } from './Scene';
import { LETTERS, WORDS } from './words';
import styles from './Play.module.css';

const closed = (vault: Vault): number[] => vault.code.map(() => 0);

/** Find the one code that all the clues are true for. */
export default function Play({ level, chooseProblems, solveTask, finishLevel, newSeed }: GameProps) {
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
  /** Which clues the last try met. The lamps go out when a dial is turned, but the help still knows. */
  const [knows, setKnows] = useState<readonly boolean[]>([]);
  const [hint, setHint] = useState(false);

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
    setKnows(lit);
    setTries(tries + 1);
    setDial(0);
    if (!lit.every(Boolean)) {
      play('missed');
      return;
    }
    play('clank');
    tone({ frequency: 70, to: 55, delay: 0.7, duration: 1.4, shape: 'triangle', volume: 0.15 });
    play('solved');
    solveTask(vault.problems.map((problem) => ({ problem, firstTry: tries === 0 && !hint })));
  };
  const next = () => {
    let following = vaults[at + 1];
    if (following) setAt(at + 1);
    else {
      finishLevel();
      const dealt = deal(level + 1);
      following = dealt[0]!;
      setVaults(dealt);
      setAt(0);
    }
    setCode(closed(following));
    setDial(0);
    setMet(null);
    setTries(0);
    setKnows([]);
    setHint(false);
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

  // One clue at a time: the first with a sum that did not light.
  const helped = hint && !open ? vault.clues.findIndex((clue, i) => !knows[i] && helpWith(clue, code)) : -1;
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
          <li key={i} className={styles.clue} data-helped={i === helped}>
            <span className={styles.lamp} data-lit={met?.[i] ?? false} role="img" aria-label={met ? (met[i] ? t.lit : t.dark) : t.untried} />
            {t.clue(clue)}
          </li>
        ))}
      </ul>
      {helped >= 0 && <MathsHint problem={helpWith(vault.clues[helped]!, code)!} />}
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
          <div className={styles.actions}>
            <Button disabled={hint || !vault.clues.some((clue) => helpWith(clue, code))} onClick={() => setHint(true)}>{t.help}</Button>
            <Button look="primary" disabled={met !== null} onClick={attempt}>{t.open}</Button>
          </div>
        </div>
      )}
    </PlayArea>
  );
}
