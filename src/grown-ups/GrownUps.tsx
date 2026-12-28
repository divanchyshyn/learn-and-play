import { useId, useRef, useState } from 'react';
import type { ChangeEvent } from 'react';
import { Link } from '../app/router';
import { useTitle } from '../app/useTitle';
import { progress, readProgress, useProgress } from '../progress';
import type { Progress } from '../progress';
import { Button, buttonClass, Dialog } from '../ui';
import { vehicles } from '../vehicles/registry';
import { topicsOf } from './topics';
import type { Choice, TopicView } from './topics';
import styles from './GrownUps.module.css';

const CHOICES = [
  { choice: 'auto', label: 'Automatisk', on: null },
  { choice: 'on', label: 'På', on: true },
  { choice: 'off', label: 'Av', on: false },
] as const satisfies readonly { choice: Choice; label: string; on: boolean | null }[];

const PROBLEMS = {
  damaged: 'Fila er skadet og kan ikke brukes. Ingenting er endret.',
  'not-ours': 'Dette er ikke en fil fra Lek og lær. Ingenting er endret.',
  'too-new': 'Fila er fra en nyere utgave. Last siden på nytt, og prøv igjen. Ingenting er endret.',
} as const;

const Bar = ({ share }: { share: number }) => (
  <span className={styles.bar} aria-hidden="true"><span style={{ width: `${Math.round(share * 100)}%` }} /></span>
);

function Topic({ topic: { title, choice, status, share, skills } }: { topic: TopicView }) {
  const name = useId();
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
              <span>{option.label}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <Bar share={share} />
      <details className={styles.details}>
        <summary>Se hva som sitter</summary>
        <ul className={styles.skills}>
          {skills.map((skill) => (
            <li key={skill.id} data-open={skill.open}>
              <span>{skill.name}</span>
              <span className={styles.status}>{skill.status}</span>
              <Bar share={skill.share} />
              {skill.difficult.length > 0 && <span className={styles.difficult}>Vanskelig nå, for eksempel: {skill.difficult.join(', ')}</span>}
            </li>
          ))}
        </ul>
      </details>
    </li>
  );
}

/** What there is in a save, in one line. */
function inWords({ kroner, memory, vehicles: built }: Progress): string {
  const names = vehicles.filter(({ slug }) => built[slug]?.launched).map(({ title }) => title.toLowerCase());
  return `${kroner} kr, ${memory.solved} løste regnestykker${names.length > 0 ? ` og ferdig ${new Intl.ListFormat('nb').format(names)}` : ''}`;
}

const today = (): string => new Date().toLocaleDateString('sv');

function download(): void {
  const address = URL.createObjectURL(new Blob([progress.exportFile()], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = address;
  link.download = `lek-og-laer-${today()}.json`;
  link.click();
  // Some browsers read it a little after the press.
  window.setTimeout(() => URL.revokeObjectURL(address), 60_000);
}

function Saving() {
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
    } else setMessage(PROBLEMS[reading.ok ? 'damaged' : reading.reason]);
  };

  return (
    <section className={styles.section}>
      <h2>Lagring</h2>
      <p>
        Alt lagres av seg selv, men bare i denne nettleseren. Sletter du nettleserdata, blir det borte. Lagre til en fil for å
        ta vare på det, eller for å flytte det til en annen enhet.
      </p>
      <p>Her og nå: {inWords(now)}.</p>
      <div className={styles.buttons}>
        <Button look="primary" onClick={() => { download(); setMessage('Fila er laget. Se blant nedlastede filer.'); }}>Lagre til fil</Button>
        <Button onClick={() => input.current?.click()}>Hent fra fil</Button>
        <input ref={input} type="file" accept=".json,application/json" hidden aria-label="Fil å hente" onChange={(event) => void choose(event)} />
      </div>
      <p role="status">{message}</p>
      {file && (
        <Dialog title="Hente fra fila?" onClose={() => setFile(null)}>
          <p>I fila: {inWords(file.progress)}.</p>
          <p>Den tar plassen til det som er her nå: {inWords(now)}.</p>
          <div className={styles.buttons}>
            <Button
              look="primary"
              onClick={() => {
                const done = progress.importFile(file.text);
                setMessage(done.ok ? 'Alt er hentet fra fila.' : PROBLEMS[done.reason]);
                setFile(null);
              }}
            >
              Hent fra fila
            </Button>
            <Button onClick={() => setFile(null)}>Avbryt</Button>
          </div>
        </Dialog>
      )}
    </section>
  );
}

/** For voksne: what is practised, what sticks, and keeping it safe. */
export default function GrownUps() {
  useTitle('For voksne');
  const memory = useProgress((p) => p.memory);
  const switches = useProgress((p) => p.switches);
  const topics = topicsOf(memory, switches);
  return (
    <div className={styles.page}>
      <h1>For voksne</h1>
      <section className={styles.section}>
        <h2>Hva som øves</h2>
        <p>
          På «Automatisk» åpner et tema når det som kommer før, sitter. Velg «På» for å åpne det nå, eller «Av» for å la det
          være. Spillene blander det som er vanskelig, nytt og lett.
        </p>
        {topics.every(({ choice }) => choice === 'off') && <p role="status">Alt er av. Da gir hvert spill de letteste oppgavene det har.</p>}
        <ul className={styles.topics}>
          {topics.map((topic) => <Topic key={topic.id} topic={topic} />)}
        </ul>
      </section>
      <Saving />
      <section className={styles.section}>
        <h2>På hjemskjermen og uten nett</h2>
        <p>Når siden har vært åpnet én gang, virker den også uten nett. Nye utgaver kommer av seg selv, og alt som er gjort, blir værende.</p>
        <p>iPhone og iPad: Trykk på Del i Safari, og velg «Legg til på Hjem-skjerm».</p>
        <p>Android: Åpne menyen i Chrome, og velg «Legg til på startsiden» eller «Installer app».</p>
        <p>På iPhone og iPad begynner appen på hjemskjermen på nytt. Lagre til fil i Safari først, og hent fila i appen.</p>
      </section>
      <Link to={{ page: 'home' }} className={buttonClass()}>Til basen</Link>
    </div>
  );
}
