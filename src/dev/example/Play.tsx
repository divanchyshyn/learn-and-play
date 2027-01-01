import { useState } from 'react';
import type { GameProps } from '../../games/contract';
import { useWords } from '../../language/useLanguage';
import { Button, Keypad, play, PlayArea, ReadAloud } from '../../ui';
import { offBy, PIPES_PER_LEVEL, toPipe } from './rules';
import type { Pipe } from './rules';
import { Scene } from './Scene';
import { WORDS } from './words';
import styles from './Play.module.css';

/** The smallest complete game: it shows every part of the contract. */
export default function Play({ level, chooseProblems, solveTask, finishLevel }: GameProps) {
  const t = useWords(WORDS);
  const deal = (): Pipe[] => chooseProblems(PIPES_PER_LEVEL).map(toPipe);
  const [pipes, setPipes] = useState(deal);
  const [at, setAt] = useState(0);
  const [typed, setTyped] = useState<number | null>(null);
  const [placed, setPlaced] = useState<number | null>(null);
  const [missed, setMissed] = useState(false);

  const pipe = pipes[at]!;
  const off = placed === null ? null : offBy(pipe, placed);

  const place = (piece: number) => {
    setPlaced(piece);
    if (offBy(pipe, piece) !== 0) {
      setMissed(true);
      setTyped(null);
      play('missed');
      return;
    }
    play('clank');
    solveTask([{ problem: pipe.problem, how: missed ? 'helped' : 'alone' }]);
    play('coins');
  };

  const next = () => {
    if (at + 1 < pipes.length) setAt(at + 1);
    else {
      finishLevel();
      setPipes(deal());
      setAt(0);
    }
    setTyped(null);
    setPlaced(null);
    setMissed(false);
  };

  const says = off === null ? t.task(pipe.gap, pipe.laid) : t.result(off);

  return (
    <PlayArea scene={<Scene gap={pipe.gap} laid={pipe.laid} piece={placed} label={t.scene(pipe.gap, pipe.laid)} />}>
      <p className={styles.line}>
        <span role="status">{says}</span>
        <ReadAloud text={t.spoken(says)} />
      </p>
      {off === 0 ? (
        <Button look="primary" onClick={next} autoFocus>{t.next}</Button>
      ) : (
        <Keypad value={typed} onChange={setTyped} onSubmit={place} maxDigits={3} unit="m" />
      )}
      <p className={styles.level}>{t.level(level)}</p>
    </PlayArea>
  );
}
