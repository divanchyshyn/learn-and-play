import { useState } from 'react';
import { evening, morning } from '../three';
import { Button } from '../ui';
import LookScene from './LookScene';
import styles from './LookPage.module.css';

/** Two versions of the light, to choose between. */
export function LookPage() {
  const [low, setLow] = useState(false);
  return (
    <main className={styles.page}>
      <LookScene look={low ? evening : morning} />
      <div className={styles.choice}>
        <Button look={low ? 'plain' : 'primary'} aria-pressed={!low} onClick={() => setLow(false)}>A: Grå morgen</Button>
        <Button look={low ? 'primary' : 'plain'} aria-pressed={low} onClick={() => setLow(true)}>B: Kveldssol</Button>
      </div>
    </main>
  );
}
