import { useRef, useState } from 'react';
import type { ChangeEvent, ReactNode } from 'react';
import { Link } from '../app/router';
import { useTitle } from '../app/useTitle';
import { WORDS as APP } from '../app/words';
import { INSTALLED } from '../games/installed';
import type { Language } from '../language';
import { useLanguage, useWords } from '../language/useLanguage';
import { skillOf } from '../maths';
import { progress, readProgress, useProgress } from '../progress';
import type { Progress } from '../progress';
import { Button, buttonClass, Dialog } from '../ui';
import { vehicles } from '../vehicles/registry';
import { Overview } from './Overview';
import { OVERVIEW } from './overviewWords';
import { ShiftChoices, TopicChoice } from './Settings';
import { topicsOf } from './topics';
import type { TopicView } from './topics';
import { WORDS } from './words';
import styles from './GrownUps.module.css';
import overview from './Overview.module.css';

const STRANDS_HERE = new Set([...INSTALLED].map((id) => skillOf(id).strand)).size;

const Share = ({ share }: { share: number }) => (
  <span className={styles.bar} aria-hidden="true"><span style={{ width: `${Math.round(share * 100)}%` }} /></span>
);

function Topic({ topic }: { topic: TopicView }) {
  const t = useWords(WORDS);
  const { share, skills } = topic;
  return (
    <li className={styles.topic}>
      <TopicChoice topic={topic} />
      <Share share={share} />
      <details className={styles.details}>
        <summary>{t.seeWhat}</summary>
        <ul className={styles.skills}>
          {skills.map((skill) => (
            <li key={skill.id} data-open={skill.open}>
              <span>{skill.name}</span>
              <span className={styles.status}>{skill.status}</span>
              <Share share={skill.share} />
              {skill.difficult.length > 0 && <span className={styles.difficult}>{t.difficult(skill.difficult)}</span>}
            </li>
          ))}
        </ul>
      </details>
    </li>
  );
}

/** A part of the page that is folded away until it is asked for. */
function Fold({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details className={overview.fold}>
      <summary><h2>{title}</h2></summary>
      <div className={styles.section}>{children}</div>
    </details>
  );
}

/** What there is in a save, in one line. */
function inWords({ kroner, memory, vehicles: built }: Progress, language: Language): string {
  const finished = vehicles.filter(({ slug }) => built[slug]?.launched).map(({ title }) => title[language]);
  return WORDS[language].save(kroner, memory.solved, finished);
}

const today = (): string => new Date().toLocaleDateString('sv');

function download(name: string): void {
  const address = URL.createObjectURL(new Blob([progress.exportFile()], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = address;
  link.download = `${name}-${today()}.json`;
  link.click();
  // Some browsers read it a little after the press.
  window.setTimeout(() => URL.revokeObjectURL(address), 60_000);
}

function Saving() {
  const language = useLanguage();
  const t = useWords(WORDS);
  const input = useRef<HTMLInputElement>(null);
  const now = useProgress((all) => all);
  const [message, setMessage] = useState('');
  const [file, setFile] = useState<{ text: string; progress: Progress } | null>(null);

  const choose = async (event: ChangeEvent<HTMLInputElement>) => {
    const [chosen] = event.target.files ?? [];
    // The same file can then be chosen again.
    const text = await chosen?.text().catch(() => '');
    if (input.current) input.current.value = '';
    if (text === undefined) return;
    const reading = readProgress(text);
    if (reading.ok && reading.whole) {
      setMessage('');
      setFile({ text, progress: reading.progress });
    } else setMessage(t.problems[reading.ok ? 'damaged' : reading.reason]);
  };

  return (
    <section className={styles.section}>
      <h2>{t.saving}</h2>
      <p>{t.savingText}</p>
      <p>{t.now(inWords(now, language))}</p>
      <div className={styles.buttons}>
        <Button look="primary" onClick={() => { download(t.file); setMessage(t.made); }}>{t.toFile}</Button>
        <Button onClick={() => input.current?.click()}>{t.fromFile}</Button>
        <input ref={input} type="file" accept=".json,application/json" hidden aria-label={t.fileToFetch} onChange={(event) => void choose(event)} />
      </div>
      <p role="status">{message}</p>
      {file && (
        <Dialog title={t.ask} onClose={() => setFile(null)}>
          <p>{t.inFile(inWords(file.progress, language))}</p>
          <p>{t.replaces(inWords(now, language))}</p>
          <div className={styles.buttons}>
            <Button
              look="primary"
              onClick={() => {
                const done = progress.importFile(file.text);
                setMessage(done.ok ? t.fetched : t.problems[done.reason]);
                setFile(null);
              }}
            >
              {t.fetch}
            </Button>
            <Button onClick={() => setFile(null)}>{t.cancel}</Button>
          </div>
        </Dialog>
      )}
    </section>
  );
}

/** For voksne: what is practised, what sticks, and keeping it safe. */
export default function GrownUps() {
  const language = useLanguage();
  const t = useWords(WORDS);
  const o = useWords(OVERVIEW);
  const { toBase } = useWords(APP);
  useTitle(t.title);
  const memory = useProgress((p) => p.memory);
  // Chosen again when an adult turns something on or off.
  useProgress((p) => p.switches);
  const topics = topicsOf(memory, progress.course(), language);
  return (
    <div className={styles.page}>
      <h1>{t.title}</h1>
      <p>{o.private}</p>
      <Overview topics={topics} />
      <Fold title={t.practised}>
        <p>{t.practisedText}</p>
        {STRANDS_HERE > 1 && <p>{t.together}</p>}
        <ul className={styles.topics}>
          {topics.map((topic) => <Topic key={topic.id} topic={topic} />)}
        </ul>
      </Fold>
      {topics.every(({ choice }) => choice === 'off') && <p role="status">{t.allOff}</p>}
      <section className={styles.section}>
        <h2>{t.shift}</h2>
        <p>{t.shiftText}</p>
        <ShiftChoices />
      </section>
      <Saving />
      <Fold title={t.home}>
        {t.homeText.map((line) => <p key={line}>{line}</p>)}
      </Fold>
      <Link to={{ page: 'home' }} className={buttonClass()}>{toBase}</Link>
    </div>
  );
}
