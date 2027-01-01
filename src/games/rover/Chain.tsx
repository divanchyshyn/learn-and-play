import { Plate } from '../../teach';
import { effectText, WORDS } from './words';
import { useWords } from '../../language/useLanguage';
import type { Link } from './rules';
import styles from './Play.module.css';

/** Boxes in the first row. A row that goes on starts one place in, so that its arrow has room. */
const PER_ROW = 6;
const WIDE_BOX = 32;
const GAP = 26;

/** A way as a sum from left to right: a box for the battery, and an arrow for every tile. The first `known` are worked out. */
export function Chain({ charge, links, known, says, line }: { charge: number; links: readonly Link[]; known: number; says: string; line: string }) {
  const { show } = useWords(WORDS);
  const boxes = links.length + 1;
  const rows = boxes <= PER_ROW ? 1 : 1 + Math.ceil((boxes - PER_ROW) / (PER_ROW - 1));
  const row = 100 / rows;
  const high = Math.min(30, row - 5);
  const wide = Math.min(boxes, PER_ROW);
  const left = (340 - wide * WIDE_BOX - (wide - 1) * GAP) / 2;
  return (
    <Plate says={says} line={line}>
      {Array.from({ length: boxes }, (_, i) => {
        const over = i - PER_ROW;
        const x = left + (over < 0 ? i : 1 + (over % (PER_ROW - 1))) * (WIDE_BOX + GAP);
        const y = (over < 0 ? 0.5 : 1.5 + Math.floor(over / (PER_ROW - 1))) * row;
        const value = i === 0 ? charge : i <= known ? links[i - 1]!.after : null;
        return (
          <g key={i}>
            {i > 0 && (
              <>
                <path className={styles.link} d={`M${x - GAP + 3} ${y + 3}H${x - 3}m-6 -4l6 4l-6 4`} />
                <text className={styles.op} x={x - GAP / 2} y={y - 2} textAnchor="middle">{effectText(links[i - 1]!.effect)}</text>
              </>
            )}
            <rect className={value === null ? styles.empty : styles.full} x={x} y={y - high / 2} width={WIDE_BOX} height={high} rx={3} />
            <text className={value === null ? styles.asks : styles.holds} x={x + WIDE_BOX / 2} y={y + 5} textAnchor="middle">{value === null ? '?' : show(value)}</text>
          </g>
        );
      })}
    </Plate>
  );
}
