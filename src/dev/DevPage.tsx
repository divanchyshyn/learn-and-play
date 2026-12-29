import { lazy, Suspense, useState } from 'react';
import type { ReactNode } from 'react';
import { Link } from '../app/router';
import { useLanguage } from '../language/useLanguage';
import { createRng, isSkillId, makeProblem, openSkills, problemSpeech, problemText, skillOf, skillProgress, SKILLS } from '../maths';
import type { SkillId } from '../maths';
import { progress, useProgress } from '../progress';
import { Button, buttonClass, Dialog, GroupRows, IconButton, Keypad, Kroner, MathsHint, NumberLine, PlaceBlocks, play, ReadAloud } from '../ui';
import styles from './DevPage.module.css';

const TestScene = lazy(() => import('./TestScene'));
const AllPlaces = lazy(() => import('./AllPlaces'));

function Part({ name, wide, children }: { name: string; wide?: boolean; children: ReactNode }) {
  return (
    <section className={`${styles.part} ${wide ? styles.wide : ''}`}>
      <h2>{name}</h2>
      {children}
    </section>
  );
}

function Maths() {
  const language = useLanguage();
  const [skill, setSkill] = useState<SkillId>('table7');
  const [seed, setSeed] = useState(1);
  const problem = makeProblem(skill, createRng(seed));
  return (
    <>
      <div className={styles.row}>
        <select aria-label="Skill" value={skill} onChange={(event) => isSkillId(event.target.value) && setSkill(event.target.value)}>
          {SKILLS.map(({ id, name }) => <option key={id} value={id}>{name[language]}</option>)}
        </select>
        <Button onClick={() => setSeed(seed + 1)}>Next seed</Button>
        <ReadAloud text={problemSpeech(problem, language)} />
      </div>
      <p>{problemText(problem)} ({problem.fact})</p>
      <MathsHint problem={problem} />
    </>
  );
}

function Player() {
  const language = useLanguage();
  const now = useProgress((p) => p);
  const open = openSkills(now.memory, now.switches);
  const solve = (count: number) => {
    for (let i = 0; i < count; i += 1) {
      progress.solveTask(progress.chooseProblems(SKILLS.map(({ id }) => id), 1, `${now.memory.solved + i}`).map((problem) => ({ problem, firstTry: true })));
    }
  };
  return (
    <>
      <div className={styles.row}>
        <Button onClick={() => solve(1)}>Solve 1</Button>
        <Button onClick={() => solve(50)}>Solve 50</Button>
        <Kroner amount={now.kroner} />
      </div>
      <p>
        {now.memory.solved} solved. Open:{' '}
        {open.map((id) => {
          const { known, needed } = skillProgress(now.memory, id);
          return `${skillOf(id).name[language]} ${Math.min(known, needed)}/${needed}`;
        }).join(', ')}
      </p>
    </>
  );
}

/** Every shared part in one place, for whoever builds or changes one. In English: no player sees it. */
export function DevPage() {
  const [number, setNumber] = useState<number | null>(null);
  const [sent, setSent] = useState<number | null>(null);
  const [place, setPlace] = useState(34);
  const [open, setOpen] = useState(false);
  const [places, setPlaces] = useState(false);
  return (
    <div className={styles.page}>
      <h1 className={styles.wide}>Shared parts</h1>
      <Part name="Stage, materials and Sign" wide>
        <div className={styles.scene}>
          <Suspense>
            <TestScene />
          </Suspense>
        </div>
        <div className={styles.row}>
          <Link to={{ page: 'game', slug: 'example' }} className={buttonClass('primary')}>Open the example game</Link>
        </div>
      </Part>
      <Part name="The base with every place" wide>
        <div className={styles.harbour}>
          {places && <Suspense><AllPlaces /></Suspense>}
          {!places && <Button onClick={() => setPlaces(true)}>Show</Button>}
        </div>
      </Part>
      <Part name="Buttons and sounds">
        <div className={styles.row}>
          <Button look="primary" onClick={() => play('solved')}>Primary</Button>
          <Button onClick={() => play('missed')}>Plain</Button>
          <Button look="quiet" onClick={() => play('clank')}>Quiet</Button>
          <Button disabled>Disabled</Button>
          <IconButton icon="check" label="Icon" onClick={() => play('coins')} />
          <Button onClick={() => setOpen(true)}>Dialog</Button>
        </div>
        {open && (
          <Dialog title="Dialog" onClose={() => setOpen(false)}>
            <p>Escape, the cross or a press outside closes it.</p>
            <Button look="primary" onClick={() => setOpen(false)}>Close</Button>
          </Dialog>
        )}
      </Part>
      <Part name="Keypad">
        <Keypad value={number} onChange={setNumber} onSubmit={setSent} unit="m" />
        <p>Submitted: {sent ?? 'nothing'}</p>
      </Part>
      <Part name="NumberLine">
        <NumberLine min={0} max={100} value={place} onChange={setPlace} />
        <NumberLine min={0} max={20} jumps={[{ from: 8, to: 10 }, { from: 10, to: 15 }]} />
        <NumberLine min={0} max={1000} marks={500} labels={500} value={640} hideValue />
      </Part>
      <Part name="PlaceBlocks and GroupRows">
        <PlaceBlocks value={place} />
        <PlaceBlocks value={246} />
        <GroupRows rows={7} columns={8} />
      </Part>
      <Part name="Problems and hints">
        <Maths />
      </Part>
      <Part name="Progress">
        <Player />
      </Part>
    </div>
  );
}
