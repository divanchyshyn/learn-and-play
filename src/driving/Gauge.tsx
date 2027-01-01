import { useLanguage, useWords } from '../language/useLanguage';
import { fuelIn, TANK, useProgress } from '../progress';
import type { Energy } from '../vehicles/contract';
import { litresIn, LITRE } from './rules';
import { WORDS } from './words';
import styles from './Driving.module.css';

/** `8 liter`, `1 litre`. */
export function useAmount(energy: Energy): (litres: number) => string {
  const language = useLanguage();
  const t = useWords(WORDS);
  return (litres) => t.left(litres, energy.unit[litres === 1 ? 'one' : 'many'][language]);
}

/** How full it is. `more` is what the player thinks of buying. */
export function Tank({ ml, more = 0 }: { ml: number; more?: number }) {
  return (
    <span className={styles.tank} data-low={ml <= 3 * LITRE} aria-hidden="true">
      <span className={styles.more} style={{ width: `${Math.min(100, ((ml + more * LITRE) / TANK) * 100)}%` }} />
      <span className={styles.level} style={{ width: `${(ml / TANK) * 100}%` }} />
    </span>
  );
}

/** The gauge. Press it to buy more. */
export function Gauge({ energy, slug, onOpen }: { energy: Energy; slug: string; onOpen: () => void }) {
  const language = useLanguage();
  const t = useWords(WORDS);
  const ml = useProgress((p) => fuelIn(p.vehicles[slug]));
  const left = useAmount(energy)(litresIn(ml));
  return (
    <button type="button" className={styles.gauge} aria-label={t.gauge(energy.name[language], left)} onClick={onOpen}>
      <span>{left}</span>
      <Tank ml={ml} />
    </button>
  );
}
