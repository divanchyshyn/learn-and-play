import { useState } from 'react';
import styles from './Kroner.module.css';

/** An amount with a coin. The coin has a hole, as real one- and five-krone coins do. */
export function Kroner({ amount }: { amount: number }) {
  return (
    <span className={styles.kroner}>
      <svg className={styles.coin} width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
        <path fill="var(--brass-light)" stroke="var(--brass)" strokeWidth="1.5" fillRule="evenodd" d="M12 1.5a10.5 10.5 0 1 0 0 21 10.5 10.5 0 0 0 0-21Zm0 7.5a3 3 0 1 1 0 6 3 3 0 0 1 0-6Z" />
      </svg>
      {amount} kr
    </span>
  );
}

/** The player's kroner. When more are earned, it shows how many for a moment. */
export function Purse({ amount }: { amount: number }) {
  const [shown, setShown] = useState({ amount, earned: 0, times: 0 });
  if (shown.amount !== amount) setShown({ amount, earned: amount - shown.amount, times: shown.times + 1 });
  return (
    <span className={styles.kroner} role="status">
      <Kroner amount={amount} />
      {shown.earned > 0 && <span key={shown.times} className={styles.earned}>+{shown.earned}</span>}
    </span>
  );
}
