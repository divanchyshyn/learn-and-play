import { useEffect, useRef } from 'react';
import { useWords } from '../language/useLanguage';
import { useProgress } from '../progress';
import { Button, Dialog, play } from '../ui';
import { Lamps } from './Lamps';
import { activeShift } from './rules';
import styles from './Shift.module.css';
import { WORDS } from './words';

/** A short moment when a job is over, on top of the game, and then back to the harbour. */
export function JobDone({ onLeave }: { onLeave: () => void }) {
  const t = useWords(WORDS);
  const shift = activeShift(useProgress((p) => p.shifts));
  const on = useRef<HTMLDivElement>(null);
  const done = shift ? Math.min(shift.tasks, shift.job.tasks) : 0;
  const whole = shift !== null && done === shift.tasks;
  useEffect(() => {
    if (whole) play('solved');
    // The window has put the focus on its cross. Enter should go on.
    on.current?.querySelector('button')?.focus();
  }, [whole]);
  if (!shift) return null;
  return (
    <Dialog title={whole ? t.jobDone : t.later} onClose={onLeave}>
      <div className={styles.done}>
        <Lamps done={done} all={shift.tasks} label={t.tasks(done, shift.tasks)} slowly />
        <div ref={on}><Button look="primary" onClick={onLeave}>{t.toHarbour}</Button></div>
      </div>
    </Dialog>
  );
}
