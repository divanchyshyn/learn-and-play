import { useWords } from '../../language/useLanguage';
import { Plate } from '../../teach';
import type { Link } from './rules';
import { termText, WORDS } from './words';
import styles from './Play.module.css';

const ROWS = 3;
const WIDE_STEP = 150;
const HIGH_STEP = 30;

/**
 * The way, one step at a time, each on a small plate of its own: never a line with several steps, which would be wrong where
 * doubling or halving is among them. The first `known` are worked out, the next is asked, and of the rest only what is painted.
 */
export function Steps({ links, known, says }: { links: readonly Link[]; known: number; says: string }) {
  const { show } = useWords(WORDS);
  const columns = links.length > ROWS ? 2 : 1;
  const rows = Math.min(ROWS, links.length);
  const left = (340 - columns * WIDE_STEP - (columns - 1) * 12) / 2;
  const top = (100 - rows * (HIGH_STEP + 3) + 3) / 2;
  return (
    <Plate says={says}>
      {links.map(({ before, effect, after }, i) => {
        const x = left + Math.floor(i / ROWS) * (WIDE_STEP + 12);
        const y = top + (i % ROWS) * (HIGH_STEP + 3);
        const done = i < known;
        const words = done || i === known ? `${show(before)} ${termText(effect)} = ${done ? show(after) : '?'}` : termText(effect);
        return (
          <g key={i}>
            <rect className={done ? styles.full : styles.empty} x={x} y={y} width={WIDE_STEP} height={HIGH_STEP} rx={3} />
            <text className={done ? styles.holds : i === known ? styles.asks : styles.op} x={x + WIDE_STEP / 2} y={y + HIGH_STEP / 2 + 6} textAnchor="middle">{words}</text>
          </g>
        );
      })}
    </Plate>
  );
}
