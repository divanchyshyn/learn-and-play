import type { CSSProperties } from 'react';
import { isCoin } from './rules';
import type { Money as Value } from './rules';
import styles from './Money.module.css';

const COINS: Partial<Record<Value, { wide: string; look: string }>> = {
  1: { wide: '2.25rem', look: `${styles.silver} ${styles.holed}` },
  5: { wide: '2.625rem', look: `${styles.silver} ${styles.holed}` },
  10: { wide: '2.5rem', look: styles.gold! },
  20: { wide: '2.75rem', look: styles.gold! },
};
const NOTES: Partial<Record<Value, string>> = { 50: '#3f7a55', 100: '#a83c43', 200: '#2f6690', 500: '#a2662a', 1000: '#6d4f86' };

/** A coin or a note. */
export function Money({ value }: { value: Value }) {
  const coin = COINS[value];
  if (isCoin(value) && coin) return <span className={`${styles.coin} ${coin.look}`} style={{ '--wide': coin.wide } as CSSProperties}><span>{value}</span></span>;
  return <span className={styles.note} style={{ '--tint': NOTES[value] } as CSSProperties}>{value}</span>;
}
