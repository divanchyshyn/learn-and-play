import { Button } from '../../ui';
import styles from './Play.module.css';

interface Props {
  value: number;
  /** How much one press of each lever changes, largest first. */
  levers: readonly number[];
  onChange: (value: number) => void;
  onFire: () => void;
  disabled: boolean;
}

/** The winch for larger numbers: tens and ones have a lever each. */
export function Winch({ value, levers, onChange, onFire, disabled }: Props) {
  const lever = (by: number) => {
    const next = value + by;
    return (
      <Button key={by} disabled={disabled || next < 0 || next > 199} aria-label={`${by < 0 ? 'Minus' : 'Pluss'} ${Math.abs(by)}`} onClick={() => onChange(next)}>
        {by < 0 ? '−' : '+'}{Math.abs(by)}
      </Button>
    );
  };
  return (
    <div className={styles.winch} role="group" aria-label="Vinsj">
      <div className={styles.levers}>{levers.map((by) => lever(-by))}</div>
      <output className={styles.set} aria-label="Vinsjen">{value}<span>m</span></output>
      <div className={styles.levers}>{levers.map((by) => lever(by))}</div>
      <div className={styles.fire}>
        <Button look="primary" disabled={disabled || value === 0} onClick={onFire}>Skyt</Button>
      </div>
    </div>
  );
}
