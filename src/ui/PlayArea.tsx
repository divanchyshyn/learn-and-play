import type { ReactNode } from 'react';
import styles from './PlayArea.module.css';

/** The scene and its controls: controls below on a phone held upright, beside it on wider screens. */
export function PlayArea({ scene, children }: { scene: ReactNode; children: ReactNode }) {
  return (
    <div className={styles.area}>
      <div className={styles.scene}>{scene}</div>
      <div className={styles.controls}>{children}</div>
    </div>
  );
}
