import styles from './Shift.module.css';

/** Small lamps, one for each of so many, lit for those that are done. `now` marks the one that is going on. */
export function Lamps({ done, all, now = false, label, slowly = false }: { done: number; all: number; now?: boolean; label: string; /** They come on one after the other. */ slowly?: boolean }) {
  return (
    <span className={styles.lamps} role="img" aria-label={label} data-slowly={slowly}>
      {Array.from({ length: all }, (_, i) => <span key={i} className={styles.lamp} data-lit={i < done} data-now={now && i === done} style={slowly ? { animationDelay: `${150 + i * 140}ms` } : undefined} />)}
    </span>
  );
}
