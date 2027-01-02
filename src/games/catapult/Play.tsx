import { useEffect, useState } from 'react';
import type { GameProps } from '../contract';
import { MISSES } from '../misses';
import { TaskPanel } from '../TaskPanel';
import { useTries } from '../tries';
import type { Phase } from '../tries';
import { useSteps } from '../useSteps';
import { useLanguage, useWords } from '../../language/useLanguage';
import { createRng } from '../../maths';
import { hasWebGL } from '../../three';
import { Button, Keypad, noise, NumberLine, play, PlayArea, tone, useReducedMotion } from '../../ui';
import { LANDS, SWING } from './motion';
import { land, levers, practisedIn, rightAnswer, SHOTS_PER_LEVEL, shotsFor, snapOf, stepsOn } from './rules';
import type { Landing, Shot } from './rules';
import { Scene } from './Scene';
import type { Fired } from './Scene';
import { lessonFor, WORDS } from './words';
import { Winch } from './Winch';
import styles from './Play.module.css';

/** So long a miss is looked at before the help comes. */
const LOOKS = 1.5;
/** The number of the shot that the game fires itself. No player fires so many in one task. */
const ITS_OWN = 99;

const marksOf = (shot: Shot): number => (shot.kind === 'line' ? stepsOn(shot).length : 1);

/** Set the winch, or the aim on a line, so that the shot hits. */
export default function Play({ level, choosePractice, solveTask, finishLevel, nextTask, newSeed }: GameProps) {
  const t = useWords(WORDS);
  const misses = useWords(MISSES);
  const language = useLanguage();
  const calm = useReducedMotion() || !hasWebGL();
  const deal = (at: number): Shot[] => shotsFor((count) => choosePractice(count), at, createRng(newSeed()));
  const [shots, setShots] = useState(() => deal(level));
  const [at, setAt] = useState(0);
  const shot = shots[at]!;
  const line = shot.kind === 'line';
  const [set, setSet] = useState<number | null>(null);
  const [fired, setFired] = useState<Fired | null>(null);
  const [landed, setLanded] = useState(false);
  /** The last miss. */
  const [miss, setMiss] = useState<(Landing & { given: number }) | null>(null);

  const tries = useTries({
    // A number on a line is read at a glance.
    reading: line ? 2.5 : 3.5,
    tell: (how) => solveTask([{ problem: practisedIn(shot), how }]),
  });
  const { phase, open } = tries;

  const [was, setWas] = useState<Phase>(phase);
  if (was !== phase) {
    setWas(phase);
    // A typed number is begun again. What is wound in, or aimed, stays to be changed.
    if (phase === 'helping') {
      if (shot.kind !== 'line' && !levers(shot)) setSet(null);
      if (!calm) setFired(null);
    }
  }

  const id = fired?.id;
  useEffect(() => {
    if (id === undefined) return;
    const wait = setTimeout(() => {
      setLanded(true);
      noise({ frequency: 500, duration: 0.7, volume: 0.3, sharpness: 0.4 });
    }, calm ? 0 : LANDS * 1000);
    return () => clearTimeout(wait);
  }, [id, calm]);

  // The game does it: the marks come up one by one, and then it aims and fires.
  const shows = phase === 'showing';
  const marks = marksOf(shot);
  const step = useSteps(shows, marks + 2, calm ? 0 : line ? 3.2 / (marks + 1) : 1);
  const answer = rightAnswer(shot);
  const fires = shows && step === marks + 2;
  const own: Fired | null = fires ? { ...land(shot, answer), id: ITS_OWN } : null;
  useEffect(() => {
    if (fires) sounds();
  }, [fires]);

  const fire = (given: number) => {
    if (!open) return;
    const found = land(shot, given);
    const hit = found.found === 'hit';
    setSet(given);
    setFired({ ...found, id: (fired?.id ?? 0) + 1 });
    setLanded(false);
    if (!hit) setMiss({ ...found, given });
    sounds();
    tries.answer(hit, calm ? 0 : LANDS + (hit ? 0 : LOOKS));
  };

  const change = (value: number | null) => {
    if (!open) return;
    noise({ frequency: 1500, duration: 0.03, volume: 0.2 });
    setFired(null);
    setLanded(false);
    setSet(value);
  };
  const aim = (to: number) => {
    if (shot.kind !== 'line') return;
    const snap = snapOf(shot);
    const next = Math.min(shot.max, Math.max(0, Math.round(to / snap) * snap));
    if (next !== set) change(next);
  };

  const next = () => tries.goOn(() => {
    const last = at + 1 === shots.length;
    if (last) finishLevel();
    if (!nextTask()) return false;
    if (last) setShots(deal(level + 1));
    setAt(last ? 0 : at + 1);
    setSet(null);
    setFired(null);
    setLanded(false);
    setMiss(null);
    return true;
  });

  const question = t.task(shot);
  const steps = shot.kind === 'line' ? null : levers(shot);
  // The same once more would only spend the last try.
  const again = phase === 'helping' && miss !== null && set === miss.given;
  const sceneSet = shows ? (step > marks ? answer : null) : set;
  // The stone that missed is seen from when it lands.
  const lies = miss && (landed || phase !== 'asking') ? miss.at : null;
  return (
    <PlayArea
      foot={t.level(level, at + 1, SHOTS_PER_LEVEL)}
      scene={(
        <Scene
          shot={shot} count={Math.min(6, 4 + 2 * Math.floor(level / 3))} set={sceneSet} fired={shows ? own : fired} landing={!shows && landed && fired !== null}
          lies={lies} helped={phase === 'helping'} shown={shows ? Math.min(step, marks) : null} onAim={aim} label={t.scene(question)}
        />
      )}
    >
      <TaskPanel
        tries={tries}
        question={question}
        missed={miss ? misses[miss.found === 'long' ? 'long' : 'short'] : ''}
        solved={t.solved(shot)}
        lesson={lessonFor(shot, language)}
        spoken={t.spoken}
        onNext={next}
      >
        {shot.kind === 'line' ? (
          <div className={styles.aim}>
            <NumberLine min={0} max={shot.max} value={set} onChange={open ? change : undefined} snap={snapOf(shot)} marks={shot.max} labels={shot.max} hideValue label={t.aim(shot.max)} />
            <Button look="primary" disabled={!open || set === null || again} onClick={() => fire(set!)}>{t.fire}</Button>
          </div>
        ) : steps
          ? <Winch value={set ?? 0} levers={steps} onChange={change} onFire={() => fire(set ?? 0)} disabled={!open} again={again} />
          : <Keypad value={set} onChange={change} onSubmit={fire} maxDigits={2} unit={shot.kind === 'turns' ? t.turns : 'm'} submitLabel={t.fire} disabled={!open} />}
      </TaskPanel>
    </PlayArea>
  );
}

const sounds = () => {
  play('click');
  noise({ frequency: 180, duration: SWING, volume: 0.35, sharpness: 2 });
  tone({ frequency: 90, to: 50, delay: SWING - 0.05, duration: 0.25, volume: 0.25 });
};
