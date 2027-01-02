import { useId, useRef, useState } from 'react';
import type { ChangeEvent } from 'react';
import { Link } from '../app/router';
import { useTitle } from '../app/useTitle';
import { WORDS as APP } from '../app/words';
import { INSTALLED } from '../games/installed';
import type { Language } from '../language';
import { useLanguage, useWords } from '../language/useLanguage';
import { skillOf } from '../maths';
import { progress, readProgress, useProgress } from '../progress';
import type { Progress } from '../progress';
import { JOBS, setLength, TASKS } from '../shift/rules';
import { Button, buttonClass, Dialog } from '../ui';
import { vehicles } from '../vehicles/registry';
import { topicsOf } from './topics';
import type { Choice, TopicView } from './topics';
import { WORDS } from './words';
import styles from './GrownUps.module.css';

const STRANDS_HERE = new Set([...INSTALLED].map((id) => skillOf(id).strand)).size;

const CHOICES = [
  { choice: 'auto', on: null },
  { choice: 'on', on: true },
  { choice: 'off', on: false },
] as const satisfies readonly { choice: Choice; on: boolean | null }[];

const Bar = ({ share }: { share: number }) => (
  <span className={styles.bar} aria-hidden="true"><span style={{ width: `${Math.round(share * 100)}%` }} /></span>
);

function Topic({ topic: { title, choice, status, share, skills } }: { topic: TopicView }) {
  const name = useId();
  const t = useWords(WORDS);
  return (
    <li className={styles.topic}>
      <fieldset className={styles.head}>
        <legend className={styles.title}>{title}</legend>
        <p className={styles.status}>{status}</p>
        <div className={styles.choices}>
          {CHOICES.map((option) => (
            <label key={option.choice} className={styles.choice}>
              <input
                type="radio"
                name={name}
                checked={choice === option.choice}
                onChange={() => progress.switchSkills(skills.map(({ id }) => id), option.on)}
              />
              <span>{t[option.choice]}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <Bar share={share} />
      <details className={styles.details}>
        <summary>{t.seeWhat}</summary>
        <ul className={styles.skills}>
          {skills.map((skill) => (
            <li key={skill.id} data-open={skill.open}>
              <span>{skill.name}</span>
              <span className={styles.status}>{skill.status}</span>
              <Bar share={skill.share} />
              {skill.difficult.length > 0 && <span className={styles.difficult}>{t.difficult(skill.difficult)}</span>}
            </li>
          ))}
        </ul>
      </details>
    </li>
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

function Choices({ title, options, chosen, onChoose }: { title: string; options: readonly { value: number; name: string }[]; chosen: number; onChoose: (value: number) => void }) {
  const name = useId();
  return (
    <fieldset className={styles.head}>
      <legend className={styles.title}>{title}</legend>
      <div className={styles.choices}>
        {options.map((option) => (
          <label key={option.value} className={styles.choice}>
            <input type="radio" name={name} checked={chosen === option.value} onChange={() => onChoose(option.value)} />
            <span>{option.name}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** How long a shift is, or no shifts at all. */
function ShiftLength() {
  const t = useWords(WORDS);
  const { jobs, tasks } = useProgress((p) => p.shifts);
  return (
    <section className={styles.section}>
      <h2>{t.shift}</h2>
      <p>{t.shiftText}</p>
      <Choices
        title={t.jobs}
        options={[{ value: 0, name: t.noShift }, ...JOBS.map((value) => ({ value, name: t.jobsMany(value) }))]}
        chosen={jobs}
        onChoose={(value) => progress.changeShifts((shifts) => setLength(shifts, { jobs: value }))}
      />
      {jobs > 0 && (
        <Choices
          title={t.tasks}
          options={TASKS.map((value) => ({ value, name: String(value) }))}
          chosen={tasks}
          onChoose={(value) => progress.changeShifts((shifts) => setLength(shifts, { tasks: value }))}
        />
      )}
    </section>
  );
}

/** For voksne: what is practised, what sticks, and keeping it safe. */
export default function GrownUps() {
  const language = useLanguage();
  const t = useWords(WORDS);
  const { toBase } = useWords(APP);
  useTitle(t.title);
  const memory = useProgress((p) => p.memory);
  // Chosen again when an adult turns something on or off.
  useProgress((p) => p.switches);
  const topics = topicsOf(memory, progress.course(), language);
  return (
    <div className={styles.page}>
      <h1>{t.title}</h1>
      <section className={styles.section}>
        <h2>{t.practised}</h2>
        <p>{t.practisedText}</p>
        {STRANDS_HERE > 1 && <p>{t.together}</p>}
        {topics.every(({ choice }) => choice === 'off') && <p role="status">{t.allOff}</p>}
        <ul className={styles.topics}>
          {topics.map((topic) => <Topic key={topic.id} topic={topic} />)}
        </ul>
      </section>
      <ShiftLength />
      <Saving />
      <section className={styles.section}>
        <h2>{t.home}</h2>
        {t.homeText.map((line) => <p key={line}>{line}</p>)}
      </section>
      <Link to={{ page: 'home' }} className={buttonClass()}>{toBase}</Link>
    </div>
  );
}
