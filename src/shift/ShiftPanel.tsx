import { useState } from 'react';
import { Link } from '../app/router';
import { useWords } from '../language/useLanguage';
import { Button, buttonClass, Dialog, ReadAloud } from '../ui';
import { Lamps } from './Lamps';
import type { Job, Shift } from './rules';
import styles from './Shift.module.css';
import { WORDS } from './words';

export interface Named {
  slug: string;
  title: string;
}

interface Props {
  shift: Shift & { job: Job };
  places: readonly Named[];
  /** A closed place that was pressed. */
  asked: string | null;
  onPoint: (slug: string | null) => void;
  /** What is open all the time. */
  children: React.ReactNode;
}

/** Under the harbour during a shift: which job it is, and the two places to choose from. */
export function ShiftPanel({ shift, places, asked, onPoint, children }: Props) {
  const t = useWords(WORDS);
  const [list, setList] = useState(false);
  const { job, over, jobs, weather } = shift;
  const why = (slug: string): string => t.why[job.closed[slug] ?? 'upkeep'];
  const open = places.filter(({ slug }) => job.open.includes(slug));
  const closed = places.filter(({ slug }) => !job.open.includes(slug));
  const shut = closed.find(({ slug }) => slug === asked);
  const line = shut ? `${shut.title}: ${why(shut.slug)}` : `${t.weather[weather]} ${open.length === 1 ? t.only(open[0]!.title) : t.choose}`;
  const nr = t.job(over.length + 1, jobs);
  return (
    <div className={styles.panel}>
      <p className={styles.strip}>{nr}<Lamps done={over.length} all={jobs} now label={nr} /></p>
      <div className={styles.line}><p role="status">{line}</p><ReadAloud text={line} /></div>
      <ul className={styles.open}>
        {open.map(({ slug, title }) => (
          <li key={slug}>
            <Link
              to={{ page: 'game', slug }}
              className={buttonClass('primary')}
              onFocus={() => onPoint(slug)}
              onBlur={() => onPoint(null)}
              onPointerEnter={() => onPoint(slug)}
              onPointerLeave={() => onPoint(null)}
            >
              {title}
            </Link>
          </li>
        ))}
      </ul>
      <ul className={styles.rest}>
        {children}
        {closed.length > 0 && <li><Button look="quiet" onClick={() => setList(true)}>{t.closedNow}</Button></li>}
      </ul>
      {list && (
        <Dialog title={t.closedNow} onClose={() => setList(false)}>
          <ul className={styles.closed}>
            {closed.map(({ slug, title }) => (
              <li key={slug}>
                <p><strong>{title}</strong> <span>{why(slug)}</span></p>
                <ReadAloud text={`${title}. ${why(slug)}`} />
              </li>
            ))}
          </ul>
        </Dialog>
      )}
    </div>
  );
}
