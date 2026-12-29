import { useLayoutEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { useWords } from '../language/useLanguage';
import type { Problem } from '../maths';
import { Button, MathsHint } from '../ui';
import { WORDS } from './words';
import styles from './Workshop.module.css';

/** Shows what is inside as large as the room allows. The box around it gets the height it would like, and may shrink. */
function Fitted({ children }: { children: ReactNode }) {
  const room = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const [outer, inner] = [room.current!, content.current!];
    const fit = () => {
      const width = outer.clientWidth;
      let scale = 1;
      const tryIt = () => {
        inner.style.width = `${width / scale}px`;
        inner.style.transform = `scale(${scale})`;
        return inner.offsetHeight * scale;
      };
      outer.parentElement!.style.height = `${Math.ceil(tryIt())}px`;
      // Lines break in other places when it is smaller, so it is tried and not calculated.
      while (scale > 0.3 && tryIt() > outer.clientHeight + 1) scale -= 0.05;
      tryIt();
    };
    fit();
    if (typeof ResizeObserver === 'undefined') return;
    const watch = new ResizeObserver(fit);
    watch.observe(outer);
    return () => watch.disconnect();
  }, []);
  return (
    <div ref={room} className={styles.fitted}>
      <div ref={content}>{children}</div>
    </div>
  );
}

/** Pictures for the sums in a bill, one at a time so that the money still fits below. */
export function Help({ problems }: { problems: readonly Problem[] }) {
  const [at, setAt] = useState(0);
  const t = useWords(WORDS);
  const problem = problems[at];
  if (!problem) return null;
  return (
    <div className={styles.help}>
      <Fitted key={at}><MathsHint problem={problem} /></Fitted>
      {problems.length > 1 && (
        <Button aria-label={t.picture(at + 1, problems.length)} onClick={() => setAt((at + 1) % problems.length)}>{at + 1}/{problems.length}</Button>
      )}
    </div>
  );
}
