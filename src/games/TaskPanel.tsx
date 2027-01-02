import { useEffect, useRef } from 'react';
import type { FocusEvent, ReactNode } from 'react';
import { useWords } from '../language/useLanguage';
import { Picture } from '../teach';
import type { Lesson } from '../teach';
import { Button, ReadAloud } from '../ui';
import { SHOW_SECONDS } from './tries';
import type { Tries } from './tries';
import styles from './TaskPanel.module.css';

const WORDS = {
  nb: { next: 'Videre', how: 'Slik gjør du det.' },
  en: { next: 'Go on', how: 'This is how you do it.' },
};

/** Pictures a game draws itself, for what is not an equation. Draw them on a `Plate`, so that they get the same size. */
export interface OwnLesson {
  help: { picture: ReactNode; says: string };
  show: { picture: ReactNode; says: string };
}

interface Props {
  tries: Tries;
  /** The question. It stays until the task is over. */
  question: string;
  /** What the scene shows after a miss, in a few words without numbers: see `misses.ts`. */
  missed: string;
  /** What is said when the player has solved it. */
  solved: string;
  lesson: Lesson | OwnLesson;
  /** Signs and units as words, for the voice. */
  spoken?: (line: string) => string;
  /** Pressed the button to go on. Call `tries.goOn` in it. */
  onNext: () => void;
  /** The controls that make the answer, with `disabled={!tries.open}`. */
  children: ReactNode;
}

/** A number and its unit stay on one line: never `5` at the end of it and `kg` on the next. */
const together = (line: string): string => line.replace(/(\d) (?=\p{L}{1,2}(?!\p{L}))/gu, '$1\u00a0');

/**
 * Everything beside the scene but the controls of the game: the question, what a miss shows, the picture that helps, the voice, and
 * the button to go on. Every game uses it, so that two tries look and work the same everywhere.
 */
export function TaskPanel({ tries, question, missed, solved, lesson, spoken = (line) => line, onNext, children }: Props) {
  const t = useWords(WORDS);
  const { phase, open, over } = tries;
  const controls = useRef<HTMLDivElement>(null);
  const last = useRef<HTMLElement | null>(null);
  const wasClosed = useRef(false);

  // A button loses the focus while it is disabled, and the controls are gone while the button to go on is there. Give it back.
  useEffect(() => {
    if (!open) {
      wasClosed.current = true;
      return;
    }
    // Never when the page opens: then the page itself has it.
    if (!wasClosed.current) return;
    const now = document.activeElement;
    if (now && now !== document.body) return;
    (last.current?.isConnected ? last.current : controls.current)?.focus({ preventScroll: true });
  }, [open]);
  const keep = (event: FocusEvent<HTMLElement>) => {
    last.current = event.target;
  };

  const helping = phase === 'helping';
  const showing = phase === 'showing';
  const part = helping ? lesson.help : lesson.show;
  const form = helping ? 'help' : 'show';
  // A game may help with no picture at a miss, as Hvelvet does with its lamps at the first.
  const picture = !helping && !showing ? null : 'steps' in lesson.show
    // A new picture for a new form, so that the showing starts at its first step.
    ? <Picture key={form} lesson={lesson as Lesson} form={form} seconds={SHOW_SECONDS} />
    : (lesson as OwnLesson)[form].picture;
  const says =
    phase === 'asking' ? spoken(question)
    : phase === 'done' ? spoken(solved)
    : helping ? `${missed} ${spoken(question)} ${part.says}`
    : `${missed} ${t.how} ${part.says}`;

  return (
    <>
      <div className={picture ? `${styles.top} ${styles.helped}` : styles.top}>
        <div className={styles.line}>
          <p>
            <span role="status">
              {phase === 'asking' ? together(question) : phase === 'done' ? together(solved) : (
                <>
                  <span className={styles.missed}>{missed}</span>
                  {showing && ` ${t.how}`}
                  <span className="visually-hidden"> {part.says}</span>
                </>
              )}
            </span>
            {helping && <><br />{together(question)}</>}
          </p>
          <ReadAloud text={says} />
        </div>
        {picture}
      </div>
      {phase === 'done' || showing ? (
        // Not `disabled` before it works: it must have the focus, so that a keyboard and a screen reader find it.
        <Button key="next" look="primary" autoFocus aria-disabled={!over} onClick={() => over && onNext()}>{t.next}</Button>
      ) : (
        <div key="controls" ref={controls} className={styles.controls} tabIndex={-1} onFocus={keep}>{children}</div>
      )}
    </>
  );
}
