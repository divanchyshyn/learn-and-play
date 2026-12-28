import type { ReactNode } from 'react';
import { ReadAloud } from '../ui';
import { useTitle } from './useTitle';
import styles from './App.module.css';

/** A page with a few words and what to do next. */
export function Message({ title, text, children }: { title: string; text: string; children?: ReactNode }) {
  useTitle(title);
  return (
    <div className={styles.message}>
      <h1>{title}</h1>
      <p className={styles.spoken}>
        {text} <ReadAloud text={`${title}. ${text}`} />
      </p>
      {children}
    </div>
  );
}
