import { useWords } from '../language/useLanguage';
import { hintFor } from '../maths';
import type { Problem } from '../maths';
import { NumberLine } from './NumberLine';
import { WORDS } from './words';
import styles from './Counting.module.css';

const times = (count: number): number[] => Array.from({ length: count }, (_, i) => i);

/** A number up to 1000 as hundreds, tens and ones. */
export function PlaceBlocks({ value }: { value: number }) {
  const { places } = useWords(WORDS);
  const parts = [Math.floor(value / 100), Math.floor((value % 100) / 10), value % 10] as const;
  const [hundreds, tens, ones] = parts;
  const label = parts.map((count, i) => `${count} ${places[i]}`).filter((_, i) => parts[i]! > 0).join(', ') || '0';
  return (
    <div className={styles.blocks} role="img" aria-label={label}>
      {hundreds > 0 && <div className={styles.pile}>{times(hundreds).map((i) => <span key={i} className={styles.hundred} />)}</div>}
      {tens > 0 && <div className={styles.pile}>{times(tens).map((i) => <span key={i} className={styles.ten} />)}</div>}
      {ones > 0 && <div className={styles.ones}>{times(ones).map((i) => <span key={i} className={styles.one} />)}</div>}
    </div>
  );
}

/** Equal groups, one per row, as in the tables: 3 × 5 is three rows of five. */
export function GroupRows({ rows, columns }: { rows: number; columns: number }) {
  const t = useWords(WORDS);
  return (
    <div className={styles.rows} role="img" aria-label={t.rows(rows, columns)}>
      {times(rows).map((row) => (
        <div key={row} className={styles.row}>
          {times(columns).map((column) => <span key={column} className={styles.bolt} />)}
        </div>
      ))}
    </div>
  );
}

/** The picture that helps with a problem, without giving the answer. */
export function MathsHint({ problem }: { problem: Problem }) {
  const hint = hintFor(problem);
  switch (hint.kind) {
    case 'line':
      return <NumberLine min={hint.min} max={hint.max} jumps={hint.from === hint.to ? [] : [hint]} value={hint.from === hint.to ? hint.from : null} />;
    case 'rows':
      return <GroupRows rows={hint.rows} columns={hint.columns} />;
    case 'blocks':
      return (
        <div className={styles.sum}>
          {hint.numbers.map((number, i) => (
            <div key={i} className={styles.sum}>
              {i > 0 && <span className={styles.sign}>{hint.sign}</span>}
              <PlaceBlocks value={number} />
            </div>
          ))}
        </div>
      );
  }
}
