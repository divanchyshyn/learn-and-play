import { useWords } from '../../language/useLanguage';
import { Button } from '../../ui';
import { WORDS } from './words';
import styles from './Play.module.css';

interface Props {
  value: number;
  /** How much one press of each lever changes, largest first. */
  levers: readonly number[];
  onChange: (value: number) => void;
  onFire: () => void;
  disabled: boolean;
  /** This was tried already. */
  again: boolean;
}

/** The winch for larger numbers: tens and ones have a lever each. */
export function Winch({ value, levers, onChange, onFire, disabled, again }: Props) {
  const t = useWords(WORDS);
  const lever = (by: number) => {
    const next = value + by;
    return (
      <Button key={by} disabled={disabled || next < 0 || next > 199} aria-label={t.lever(by)} onClick={() => onChange(next)}>
        {by < 0 ? '−' : '+'}{Math.abs(by)}
      </Button>
    );
  };
  return (
    <div className={styles.winch} role="group" aria-label={t.winch}>
      <div className={styles.levers}>{levers.map((by) => lever(-by))}</div>
      <output className={styles.set} aria-label={t.winchAt}>{value}<span>m</span></output>
      <div className={styles.levers}>{levers.map((by) => lever(by))}</div>
      <div className={styles.fire}>
        <Button look="primary" disabled={disabled || again || value === 0} onClick={onFire}>{t.fire}</Button>
      </div>
    </div>
  );
}
