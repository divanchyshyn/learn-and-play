import { useState } from 'react';
import type { GameProps } from '../../games/contract';
import { Button, Keypad, MathsHint, play, PlayArea, ReadAloud } from '../../ui';
import { offBy, PIPES_PER_LEVEL, toPipe } from './rules';
import type { Pipe } from './rules';
import { Scene } from './Scene';
import styles from './Play.module.css';

/** The smallest complete game: it shows every part of the contract. */
export default function Play({ level, chooseProblems, solveTask, finishLevel }: GameProps) {
  const deal = (): Pipe[] => chooseProblems(PIPES_PER_LEVEL).map(toPipe);
  const [pipes, setPipes] = useState(deal);
  const [at, setAt] = useState(0);
  const [typed, setTyped] = useState<number | null>(null);
  const [placed, setPlaced] = useState<number | null>(null);
  const [helped, setHelped] = useState(false);
  const [hint, setHint] = useState(false);

  const pipe = pipes[at]!;
  const off = placed === null ? null : offBy(pipe, placed);

  const place = (piece: number) => {
    setPlaced(piece);
    if (offBy(pipe, piece) !== 0) {
      setHelped(true);
      setTyped(null);
      play('missed');
      return;
    }
    play('clank');
    solveTask([{ problem: pipe.problem, firstTry: !helped }]);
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
    setHelped(false);
    setHint(false);
  };

  const says = off === null ? `${pipe.gap} m i alt. ${pipe.laid} m er lagt.` : off === 0 ? 'Røret passer.' : off < 0 ? `${-off} m for kort.` : `${off} m for langt.`;

  return (
    <PlayArea scene={<Scene gap={pipe.gap} laid={pipe.laid} piece={placed} />}>
      <p className={styles.line}>
        <span role="status">{says}</span>
        <ReadAloud text={says.replaceAll(' m ', ' meter ')} />
      </p>
      {hint && <MathsHint problem={pipe.problem} />}
      {off === 0 ? (
        <Button look="primary" onClick={next} autoFocus>Neste</Button>
      ) : (
        <>
          <Keypad value={typed} onChange={setTyped} onSubmit={place} maxDigits={3} unit="m" />
          {!hint && (
            <Button
              onClick={() => {
                setHint(true);
                setHelped(true);
              }}
            >
              Hjelp
            </Button>
          )}
        </>
      )}
      <p className={styles.level}>Nivå {level}</p>
    </PlayArea>
  );
}
