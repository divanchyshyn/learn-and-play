import { useEffect, useEffectEvent, useState } from 'react';
import type { GameProps } from '../contract';
import { useWords } from '../../language/useLanguage';
import { hasWebGL } from '../../three';
import { Button, Keypad, MathsHint, noise, play, PlayArea, ReadAloud, tone, useReducedMotion } from '../../ui';
import { LANDS, SWING } from './motion';
import { land, levers, SHOTS_PER_LEVEL, shotsFor } from './rules';
import { Scene } from './Scene';
import type { Fired } from './Scene';
import { WORDS } from './words';
import { Winch } from './Winch';
import styles from './Play.module.css';

/** Set the winch so that the shot lands on the raft. */
export default function Play({ level, chooseProblems, solveTask, finishLevel }: GameProps) {
  const t = useWords(WORDS);
  const calm = useReducedMotion() || !hasWebGL();
  const [shots, setShots] = useState(() => shotsFor((count) => chooseProblems(count)));
  const [at, setAt] = useState(0);
  const [typed, setTyped] = useState<number | null>(null);
  const [fired, setFired] = useState<Fired | null>(null);
  const [landed, setLanded] = useState(false);
  const [helped, setHelped] = useState(false);
  const [hint, setHint] = useState(false);

  const shot = shots[at]!;
  const steps = levers(shot);
  const flying = fired !== null && !landed;
  const hit = landed && fired!.hit;

  const arrive = useEffectEvent(() => {
    setLanded(true);
    setTyped(null);
    noise({ frequency: 500, duration: 0.7, volume: 0.3, sharpness: 0.4 });
    if (!fired!.hit) {
      setHelped(true);
      play('missed');
      return;
    }
    play('clank');
    play('solved');
    solveTask([{ problem: shot.problem, firstTry: !helped }]);
  });
  const id = fired?.id;
  useEffect(() => {
    if (id === undefined) return;
    const wait = setTimeout(() => arrive(), calm ? 0 : LANDS * 1000);
    return () => clearTimeout(wait);
  }, [id, calm]);

  const fire = (given: number) => {
    setFired({ ...land(shot, given), id: (fired?.id ?? 0) + 1 });
    setLanded(false);
    noise({ frequency: 180, duration: SWING, volume: 0.35, sharpness: 2 });
    tone({ frequency: 90, to: 50, delay: SWING - 0.05, duration: 0.25, volume: 0.25 });
  };

  const set = (value: number | null) => {
    if (flying) return;
    noise({ frequency: 1500, duration: 0.03, volume: 0.2 });
    // Back to the range when the player starts on a new try.
    if (landed) setFired(null);
    setLanded(false);
    setTyped(value);
  };

  const next = () => {
    if (at + 1 < shots.length) setAt(at + 1);
    else {
      finishLevel();
      setShots(shotsFor((count) => chooseProblems(count)));
      setAt(0);
    }
    setTyped(null);
    setFired(null);
    setLanded(false);
    setHelped(false);
    setHint(false);
  };

  const question = t.task(shot);
  const says = landed ? t.result(shot, fired!) : question;
  // Miss and task together, so that nothing has to be remembered.
  const both = landed && !hit;

  return (
    <PlayArea
      foot={t.level(level, at + 1, SHOTS_PER_LEVEL)}
      scene={<Scene shot={shot} count={Math.min(6, 4 + 2 * Math.floor(level / 3))} winding={typed ?? 0} fired={fired} landing={landed} label={t.scene(question)} />}
    >
      <div className={styles.line}>
        <p>
          <span role="status">{says}</span>
          {both && <><br />{question}</>}
        </p>
        <ReadAloud text={t.spoken(both ? `${says} ${question}` : says)} />
      </div>
      {hint && !hit && <MathsHint problem={shot.problem} />}
      {hit ? (
        <Button look="primary" onClick={next} autoFocus>{t.next}</Button>
      ) : (
        <>
          {steps
            ? <Winch value={typed ?? 0} levers={steps} onChange={set} onFire={() => fire(typed ?? 0)} disabled={flying} />
            : <Keypad value={typed} onChange={set} onSubmit={fire} maxDigits={2} unit={shot.kind === 'turns' ? t.turns : 'm'} submitLabel={t.fire} disabled={flying} />}
          {!hint && (
            <Button
              onClick={() => {
                setHint(true);
                setHelped(true);
              }}
            >
              {t.help}
            </Button>
          )}
        </>
      )}
    </PlayArea>
  );
}
