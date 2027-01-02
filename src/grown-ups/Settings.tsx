import { useId } from 'react';
import { useWords } from '../language/useLanguage';
import { progress, useProgress } from '../progress';
import { JOBS, setLength, TASKS } from '../shift/rules';
import type { TopicView } from './topics';
import { WORDS } from './words';
import styles from './GrownUps.module.css';

const CHOICES = [
  { choice: 'auto', on: null },
  { choice: 'on', on: true },
  { choice: 'off', on: false },
] as const;

/** One choice of a few, as keys in a row. */
function Choices<T>({ title, status, options, chosen, onChoose }: { title: string; status?: string; options: readonly { value: T; name: string }[]; chosen: T | null; onChoose: (value: T) => void }) {
  const name = useId();
  return (
    <fieldset className={styles.head}>
      <legend className={styles.title}>{title}</legend>
      {status !== undefined && <p className={styles.status}>{status}</p>}
      <div className={styles.choices}>
        {options.map((option) => (
          <label key={String(option.value)} className={styles.choice}>
            <input type="radio" name={name} checked={chosen === option.value} onChange={() => onChoose(option.value)} />
            <span>{option.name}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** On, off, or as the learning order has it, for one topic. */
export function TopicChoice({ topic: { title, choice, status, skills } }: { topic: TopicView }) {
  const t = useWords(WORDS);
  return (
    <Choices
      title={title}
      status={status}
      options={CHOICES.map((option) => ({ value: option.choice, name: t[option.choice] }))}
      chosen={choice === 'mixed' ? null : choice}
      onChoose={(value) => progress.switchSkills(skills.map(({ id }) => id), CHOICES.find((option) => option.choice === value)!.on)}
    />
  );
}

/** How long a shift is, or no shifts at all. */
export function ShiftChoices() {
  const t = useWords(WORDS);
  const { jobs, tasks } = useProgress((p) => p.shifts);
  return (
    <>
      <Choices
        title={t.jobs}
        options={[{ value: 0, name: t.noShift }, ...JOBS.map((value) => ({ value: value as number, name: t.jobsMany(value) }))]}
        chosen={jobs}
        onChoose={(value) => progress.changeShifts((shifts) => setLength(shifts, { jobs: value }))}
      />
      {jobs > 0 && (
        <Choices
          title={t.tasks}
          options={TASKS.map((value) => ({ value: value as number, name: String(value) }))}
          chosen={tasks}
          onChoose={(value) => progress.changeShifts((shifts) => setLength(shifts, { tasks: value }))}
        />
      )}
    </>
  );
}
