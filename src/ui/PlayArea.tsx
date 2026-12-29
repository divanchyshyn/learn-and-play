import type { ReactNode } from 'react';
import styles from './PlayArea.module.css';

/** The scene and its controls: controls below on a phone held upright, beside it on wider screens. */
export function PlayArea({ scene, foot, children }: { scene: ReactNode; /** Small print under the controls, such as the level. */ foot?: string; children: ReactNode }) {
  return (
    <div className={styles.area}>
      <div className={styles.scene}>{scene}</div>
      <div className={styles.controls}>{children}{foot && <p className={styles.foot}>{foot}</p>}</div>
    </div>
  );
}
