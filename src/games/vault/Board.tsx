import { useWords } from '../../language/useLanguage';
import { dialsOf, isMet, MOST_LISTED } from './rules';
import type { Clue, Crossed, Vault } from './rules';
import { LETTERS, WORDS } from './words';
import styles from './Play.module.css';

/**
 * The board that helps: a plate with what a clue leaves over, in a hundred square or on a number line, and the way through all the
 * clues with everything that does not fit crossed out.
 */

const WIDE = 340;
const HIGH = 190;

function Frame({ says, line, children }: { says: string; line: string; children: React.ReactNode }) {
  return (
    <div className={styles.board} role="img" aria-label={says}>
      <svg className={styles.drawing} viewBox={`0 0 ${WIDE} ${HIGH}`} aria-hidden="true">{children}</svg>
      <span className={styles.caption} aria-hidden="true">{line}</span>
    </div>
  );
}

const CELL = 30;
const ROW = 17;
const LEFT = 30;
const TOP = 17;

/** Ten rows and ten columns: the first dial says the row and the second the column. */
function Square({ rows, cols, holds, struck, found }: {
  rows: number; cols: number; holds: (r: number, c: number) => boolean; struck: (r: number, c: number) => boolean; found: (r: number, c: number) => boolean;
}) {
  return (
    <>
      <text className={styles.head} x={LEFT - 8} y={TOP - 5} textAnchor="end">{`${LETTERS[rows]}↓`}</text>
      <text className={styles.head} x={LEFT + 5 * CELL} y={TOP - 5} textAnchor="middle">{`${LETTERS[cols]} →`}</text>
      {Array.from({ length: 100 }, (_, n) => {
        const r = Math.floor(n / 10);
        const c = n % 10;
        const x = LEFT + c * CELL;
        const y = TOP + r * ROW;
        const marked = holds(r, c);
        const gone = struck(r, c);
        const one = found(r, c);
        return (
          <g key={n}>
            <rect className={one ? styles.found : marked && !gone ? styles.holds : styles.cell} x={x + 0.5} y={y + 0.5} width={CELL - 1} height={ROW - 1} rx={1.5} />
            {marked && <text className={gone && !one ? styles.goneText : styles.cellText} x={x + CELL / 2} y={y + ROW / 2 + 4} textAnchor="middle">{`${r}${c}`}</text>}
            {gone && marked && !one && <line className={styles.strike} x1={x + 5} y1={y + ROW - 4} x2={x + CELL - 5} y2={y + 4} />}
          </g>
        );
      })}
    </>
  );
}

const LINE_LEFT = 20;
const LONG = 300;

/** A number line, with what fits marked on it. */
function Line({ from, to, fits, marks }: { from: number; to: number; fits: (n: number) => boolean; marks: readonly number[] }) {
  const at = (n: number): number => LINE_LEFT + ((n - from) / (to - from)) * LONG;
  const runs: [number, number][] = [];
  for (let n = from; n <= to; n += 1) {
    if (!fits(n)) continue;
    const last = runs.at(-1);
    if (last && last[1] === n - 1) last[1] = n;
    else runs.push([n, n]);
  }
  const step = (to - from) / 10;
  const y = HIGH / 2 + 8;
  return (
    <>
      {runs.map(([a, b]) => <rect key={a} className={styles.run} x={at(a) - 2} y={y - 14} width={Math.max(4, at(b) - at(a) + 4)} height={28} rx={3} />)}
      <line className={styles.rail} x1={LINE_LEFT - 6} y1={y} x2={LINE_LEFT + LONG + 6} y2={y} />
      {Array.from({ length: 11 }, (_, i) => from + i * step).map((n) => (
        <g key={n}>
          <line className={styles.rail} x1={at(n)} y1={y - 7} x2={at(n)} y2={y + 7} />
          <text className={marks.includes(n) ? styles.bold : styles.cellText} x={at(n)} y={y + 28} textAnchor="middle">{n}</text>
        </g>
      ))}
    </>
  );
}

/** The digits 0 to 9, with those that fit marked. */
function Digits({ dial, fits }: { dial: number; fits: (d: number) => boolean }) {
  return (
    <>
      <text className={styles.head} x={WIDE / 2} y={60} textAnchor="middle">{LETTERS[dial]}</text>
      {Array.from({ length: 10 }, (_, d) => (
        <g key={d}>
          <rect className={fits(d) ? styles.holds : styles.cell} x={12 + d * 32} y={78} width={28} height={36} rx={3} />
          <text className={styles.big} x={26 + d * 32} y={102} textAnchor="middle">{d}</text>
        </g>
      ))}
    </>
  );
}

const atDial = (digit: number, dial: number, others: Record<number, number>, dials: number): number[] =>
  Array.from({ length: dials }, (_, i) => (i === dial ? digit : others[i] ?? 0));

/** What one clue leaves over. The player finds the answer among them. */
export function Help({ vault, clue, says }: { vault: Vault; clue: Clue; says: string }) {
  const t = useWords(WORDS);
  const dials = vault.code.length;
  const about = dialsOf(clue, dials);
  let drawn;
  if (about === null) {
    const to = dials === 2 ? 100 : 1000;
    const marks = clue.kind === 'between' ? [clue.low, clue.high] : clue.kind === 'closer' ? [clue.to, clue.than] : [];
    drawn = <Line from={0} to={to} fits={(n) => n < to && isMet(clue, [...String(n).padStart(dials, '0')].map(Number))} marks={marks} />;
  } else if (about.length === 1) {
    drawn = <Digits dial={about[0]!} fits={(d) => isMet(clue, atDial(d, about[0]!, {}, dials))} />;
  } else {
    const [rows, cols] = [Math.min(about[0]!, about[1]!), Math.max(about[0]!, about[1]!)];
    drawn = <Square rows={rows} cols={cols} holds={(r, c) => isMet(clue, atDial(r, rows, { [cols]: c }, dials))} struck={() => false} found={() => false} />;
  }
  return <Frame says={says} line={t.clue(clue)}>{drawn}</Frame>;
}

const CHIP_WIDE = 40;
const CHIP_HIGH = 34;
const PER_ROW = 8;

/** The way through the clues. `at` is how many of them have been used. */
export function Walk({ vault, steps, at, says }: { vault: Vault; steps: readonly Crossed[]; at: number; says: string }) {
  const t = useWords(WORDS);
  const dials = vault.code.length;
  const line = at === 0 ? t.task : t.clue(vault.clues[steps[at - 1]!.clue]!);
  const fits = (code: readonly number[], upTo: number): boolean => steps.slice(0, upTo).every(({ clue }) => isMet(vault.clues[clue]!, code));
  let drawn;
  if (dials === 2) {
    drawn = (
      <Square
        rows={0} cols={1}
        holds={() => true}
        struck={(r, c) => !fits([r, c], at)}
        found={(r, c) => at === steps.length && fits([r, c], at)}
      />
    );
  } else {
    // A thousand are too many to show. From the step that leaves few enough, they are listed.
    const first = steps.findIndex(({ left }) => left.length <= MOST_LISTED);
    const listed = steps[first]!.left;
    const shown = at > first;
    const y0 = (HIGH - Math.ceil(listed.length / PER_ROW) * CHIP_HIGH) / 2;
    drawn = shown ? (
      listed.map((code, i) => {
        const x = 10 + (i % PER_ROW) * CHIP_WIDE;
        const y = y0 + Math.floor(i / PER_ROW) * CHIP_HIGH;
        const gone = !fits(code, at);
        return (
          <g key={code.join('')}>
            <rect className={at === steps.length && !gone ? styles.found : gone ? styles.cell : styles.holds} x={x + 2} y={y + 3} width={CHIP_WIDE - 4} height={CHIP_HIGH - 10} rx={3} />
            <text className={gone ? styles.goneText : styles.cellText} x={x + CHIP_WIDE / 2} y={y + 18} textAnchor="middle">{code.join('')}</text>
            {gone && <line className={styles.strike} x1={x + 8} y1={y + 22} x2={x + CHIP_WIDE - 8} y2={y + 6} />}
          </g>
        );
      })
    ) : (
      <>
        <text className={styles.head} x={WIDE / 2} y={80} textAnchor="middle">{t.boardNumber}</text>
        <text className={styles.big} x={WIDE / 2} y={115} textAnchor="middle">{`000 – ${10 ** dials - 1}`}</text>
      </>
    );
  }
  return <Frame says={says} line={line}>{drawn}</Frame>;
}

