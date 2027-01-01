import { useLanguage, useWords } from '../language/useLanguage';
import { Button, ReadAloud } from '../ui';
import type { Drives } from '../vehicles/contract';
import { WORDS } from './words';
import styles from './Driving.module.css';

/** What lies where the controls were when there is nothing left to run on. It is small, so that the player can stay and look. */
export function Empty({ energy, onFill, onTow }: {
  energy: Drives;
  onFill: () => void;
  /** Left out when it is home already. */
  onTow?: () => void;
}) {
  const language = useLanguage();
  const t = useWords(WORDS);
  const text = energy.empty[language];
  return (
    <div className={styles.empty}>
      <p className={styles.line}>
        <span role="status">{text}</span>
        <ReadAloud text={text} />
      </p>
      <div className={styles.row}>
        {onTow && <Button onClick={onTow}>{energy.home[language]}</Button>}
        <Button look="primary" onClick={onFill}>{t.fillUp}</Button>
      </div>
    </div>
  );
}
