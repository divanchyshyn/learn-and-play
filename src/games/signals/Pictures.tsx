/** The flags and boards drawn flat: on the buttons, on the plate that helps, and in place of the scene without 3D. */
import { Plate, WIDE } from '../../teach';
import { CLOTH, DESIGNS } from './flags';
import type { Shape } from './flags';
import { ROW } from './rules';
import type { Sign } from './rules';
import type { Board, Flag, View } from './view';
import styles from './Play.module.css';

const path = (shape: Shape): string => ('points' in shape ? `M${shape.points.map(([x, y]) => `${x} ${y}`).join('L')}Z` : '');

function Cloth({ sign }: { sign: Sign }) {
  const { field, ink, shapes } = DESIGNS[sign];
  return (
    <>
      <rect width={CLOTH.wide} height={CLOTH.high} fill={field} />
      {shapes.map((shape, i) => ('circle' in shape
        ? <circle key={i} cx={shape.circle[0]} cy={shape.circle[1]} r={shape.circle[2]} fill={ink} />
        : <path key={i} d={path(shape)} fill={ink} />))}
    </>
  );
}

/** One flag as on the buttons. */
export function FlagIcon({ sign }: { sign: Sign }) {
  return <svg className={styles.flag} viewBox={`0 0 ${CLOTH.wide} ${CLOTH.high}`} aria-hidden="true"><Cloth sign={sign} /></svg>;
}

/** The line of flags, six to a row as at the mast. */
function Flags({ flags, round, top }: { flags: readonly Flag[]; round?: readonly [number, number]; top: number }) {
  const step = 48;
  const scale = 4;
  const left = (WIDE - ROW * step) / 2 + (step - CLOTH.wide * scale) / 2;
  const high = CLOTH.high * scale;
  const at = (i: number) => ({ x: left + (i % ROW) * step, y: top + Math.floor(i / ROW) * (high + 14) });
  return (
    <>
      {flags.map(({ sign, limp }, i) => {
        const { x, y } = at(i);
        return (
          <g key={i} transform={`translate(${x} ${y}) scale(${scale})`}>
            {sign === null
              ? <rect className={styles.hole} x={0.3} y={0.3} width={CLOTH.wide - 0.6} height={CLOTH.high - 0.6} />
              : <g transform={limp ? 'translate(2.5 0) skewY(14) scale(0.5 1)' : undefined} opacity={limp ? 0.6 : 1}><Cloth sign={sign} /></g>}
          </g>
        );
      })}
      {round && (() => {
        const [from, to] = [at(round[0]), at(round[1])];
        return <path className={styles.bracket} d={`M${from.x - 2} ${from.y + high + 2}v6H${to.x + CLOTH.wide * scale + 2}v-6`} />;
      })()}
    </>
  );
}

function Boards({ boards, jumps, shownJumps, top }: { boards: readonly Board[]; jumps: readonly string[]; shownJumps: number; top: number }) {
  const step = WIDE / boards.length;
  const wide = Math.min(40, step - 8);
  const middle = (i: number) => i * step + step / 2;
  return (
    <>
      {boards.map(({ value, look }, i) => (
        <g key={i}>
          <rect className={look === 'set' ? styles.setBoard : styles.board} x={middle(i) - wide / 2} y={top} width={wide} height={30} rx={3} />
          <text className={styles.digits} x={middle(i)} y={top + 21}>{look === 'dark' ? '' : value ?? '?'}</text>
        </g>
      ))}
      {jumps.map((label, i) => {
        if (i >= shownJumps || !label) return null;
        const [a, b] = [middle(i) + 4, middle(i + 1) - 4];
        return (
          <g key={i}>
            <path className={styles.arc} d={`M${a} ${top - 3}Q${(a + b) / 2} ${top - 27} ${b} ${top - 3}m-7 -3l7 3l0 -8`} />
            <text className={styles.jump} x={(a + b) / 2} y={top - 21}>{label}</text>
          </g>
        );
      })}
    </>
  );
}

const sign = (from: number, to: number): string => `${to > from ? '+' : '−'}${Math.abs(to - from)}`;

/** The picture that helps, with the jump at one place written and the others only drawn. */
export function HelpPlate({ view, says, line }: { view: View; says: string; line: string }) {
  return (
    <Plate says={says} line={line}>
      {view.kind === 'flags'
        ? <Flags flags={view.flags} round={view.round} top={view.flags.length > ROW ? 12 : 30} />
        : <Boards boards={view.boards} top={52} shownJumps={view.boards.length} jumps={view.boards.slice(1).map((_, i) => (i === view.jumps?.from ? view.jumps.label : ' '))} />}
    </Plate>
  );
}

/** All of it: every flag, or every board with every jump. */
export function ShowPlate({ view, says, values }: { view: View; says: string; values?: readonly number[] }) {
  return (
    <Plate says={says}>
      {view.kind === 'flags'
        ? <Flags flags={view.flags} round={view.round} top={view.flags.length > ROW ? 12 : 30} />
        : <Boards boards={view.boards} top={52} shownJumps={view.boards.length} jumps={view.boards.slice(1).map((_, i) => (values ? sign(values[i]!, values[i + 1]!) : ''))} />}
    </Plate>
  );
}

/** In place of the scene when the device cannot draw 3D. */
export function Flat({ view }: { view: View }) {
  const high = view.kind === 'flags' ? Math.ceil(view.flags.length / ROW) * 46 : 78;
  return (
    <svg className={styles.flatView} viewBox={`0 0 ${WIDE} ${high}`} aria-hidden="true">
      {view.kind === 'flags'
        ? <Flags flags={view.flags} round={view.round} top={2} />
        : <Boards boards={view.boards} top={44} shownJumps={view.boards.length} jumps={view.boards.slice(1).map((_, i) => (i === view.jumps?.from ? view.jumps.label : view.jumps ? ' ' : ''))} />}
    </svg>
  );
}
