import { useEffect, useMemo, useState } from 'react';
import type { GameProps } from '../contract';
import { MISSES } from '../misses';
import { TaskPanel } from '../TaskPanel';
import { SHOW_SECONDS, useTries } from '../tries';
import type { Phase } from '../tries';
import { useSteps } from '../useSteps';
import { useLanguage, useWords } from '../../language/useLanguage';
import { createRng } from '../../maths';
import { hasWebGL } from '../../three';
import { Button, Keypad, play, PlayArea, tone, useReducedMotion } from '../../ui';
import { afterMiss, BRIDGES_PER_LEVEL, bridgesFor, build, chosenBeams, MOST_EQUAL, nothing, practisedIn, rightChoice } from './rules';
import type { Bridge, Choice, Outcome } from './rules';
import { LAYS, Scene } from './Scene';
import type { View } from './Scene';
import { lessonFor, sumOf, WORDS } from './words';
import styles from './Play.module.css';

/** So long a miss is looked at before the help comes. */
const LOOKS = 1.5;
const READING = 3.5;
/** The crane brings so many one by one when the game does it. More than that are laid at once after each other. */
const MOST_BROUGHT = 3;

/** Beams that were right at the first try, and are still chosen. */
const standingIn = (start: Choice, choice: Choice): readonly number[] =>
  ('beams' in start && 'beams' in choice ? choice.beams.filter((i) => start.beams.includes(i)) : []);

/** How the game does it: what is seen at each step. */
function showing(bridge: Bridge, right: Choice, kept: number): View[] {
  const before = bridge.kind === 'mixed' && bridge.laid > 0 ? [bridge.laid] : [];
  const beams = chosenBeams(bridge, right);
  const empty: View = { standing: before, lifted: [], hook: 'low', carrying: 0, off: 0 };
  if (bridge.kind === 'cut') {
    const off = bridge.beam - bridge.gap;
    return [{ ...empty, lifted: [bridge.beam], hook: 'high' }, { ...empty, lifted: beams, hook: 'high', off }, { ...empty, lifted: beams, off }, { ...empty, lifted: beams, off }];
  }
  if (bridge.kind === 'carry') return [...beams.map((_, i): View => ({ ...empty, hook: 'up', carrying: i })), { ...empty, carrying: beams.length }];
  const last: View = { ...empty, standing: [...before, ...beams] };
  const places = beams.slice(kept).map((beam, i) => ({ standing: [...before, ...beams.slice(0, kept + i)], beam }));
  // Up after it, and down with it.
  if (places.length <= MOST_BROUGHT) return [...places.flatMap(({ standing, beam }): View[] => [{ ...empty, standing, hook: 'up' }, { ...empty, standing, lifted: [beam] }]), last];
  return [...places.map(({ standing }): View => ({ ...empty, standing, hook: 'up' })), last];
}

/** Fill the opening exactly. The crane lays the bridge, and the lorry drives over. */
export default function Play({ level, chooseProblems, solveTask, finishLevel, nextTask, newSeed }: GameProps) {
  const t = useWords(WORDS);
  const misses = useWords(MISSES);
  const language = useLanguage();
  const calm = useReducedMotion() || !hasWebGL();
  const deal = (at: number): Bridge[] => bridgesFor((count) => chooseProblems(count), at, createRng(newSeed()));
  const [bridges, setBridges] = useState(() => deal(level));
  const [at, setAt] = useState(0);
  const bridge = bridges[at]!;
  const [choice, setChoice] = useState<Choice>(() => nothing(bridge));
  const [typed, setTyped] = useState<number | null>(null);
  /** The bridge that hangs in the crane, and whether it has come as far as it goes. */
  const [laid, setLaid] = useState<{ outcome: Outcome; choice: Choice; there: readonly number[] } | null>(null);
  const [rests, setRests] = useState(false);
  /** What is chosen when the second try begins. Beams that were right lie there. */
  const [start, setStart] = useState<Choice>(() => nothing(bridge));
  /** What missed, when all of it lies there still. The same once more would only spend the last try. */
  const [tried, setTried] = useState<Choice | null>(null);
  const [miss, setMiss] = useState<Outcome>('short');

  const tries = useTries({
    reading: READING,
    tell: (how) => {
      const filled = how === 'alone' || how === 'helped' ? choice : rightChoice(bridge, choice);
      solveTask(practisedIn(bridge, filled).map((problem) => ({ problem, how })));
      if (how === 'alone' || how === 'helped') crosses();
    },
  });
  const { phase, open } = tries;

  const [was, setWas] = useState<Phase>(phase);
  if (was !== phase) {
    setWas(phase);
    if (phase === 'helping') {
      const stays = afterMiss(bridge, choice);
      setStart(stays);
      setChoice(stays);
      setTried(isSame(stays, choice) ? stays : null);
      if (!calm) setLaid(null);
    }
  }

  useEffect(() => {
    if (!laid || rests) return;
    const wait = setTimeout(() => {
      setRests(true);
      play('clank');
    }, calm ? 0 : LAYS * 1000);
    return () => clearTimeout(wait);
  }, [laid, rests, calm]);

  // The game does it: what was right stays, and the rest is laid.
  const shows = phase === 'showing';
  const steps = useMemo(() => {
    if (!shows) return null;
    const right = rightChoice(bridge, choice);
    const kept = 'beams' in right && 'beams' in choice ? right.beams.filter((i) => choice.beams.includes(i)).length : 0;
    return showing(bridge, right, kept);
  }, [shows, bridge, choice]);
  const count = steps ? steps.length - 1 : 0;
  const step = useSteps(shows, count, calm ? 0 : Math.min(1.1, SHOW_SECONDS / Math.max(1, count)));
  const finished = shows && step === count;
  useEffect(() => {
    if (!finished) return;
    play('clank');
    crosses();
  }, [finished]);

  const view = useMemo((): View => {
    if (steps) return steps[step]!;
    const fixed = bridge.kind === 'mixed' && bridge.laid > 0 ? [bridge.laid] : [];
    const cuts = bridge.kind === 'cut';
    const there = laid?.there ?? standingIn(start, choice);
    const standing = [...fixed, ...chosenBeams(bridge, { beams: there })];
    if (!laid) return { standing, lifted: cuts ? [bridge.beam] : [], hook: cuts ? 'high' : 'low', carrying: 0, off: 0 };
    const { choice: built } = laid;
    const lifted = chosenBeams(bridge, 'beams' in built ? { beams: built.beams.filter((i) => !there.includes(i)) } : built);
    if (bridge.kind === 'carry') return { standing: [], lifted: [], hook: 'low', carrying: lifted.length, off: 0 };
    return { standing, lifted, hook: 'low', carrying: 0, off: cuts && 'off' in built ? Math.min(built.off, bridge.beam) : 0 };
  }, [steps, step, bridge, choice, start, laid]);

  const lay = (given: Choice) => {
    if (!open) return;
    const found = build(bridge, given);
    setChoice(given);
    setTyped(null);
    setLaid({ outcome: found, choice: given, there: standingIn(start, given) });
    setRests(false);
    if (found !== 'right') setMiss(found);
    tone({ frequency: 140, to: 190, duration: LAYS, shape: 'triangle', volume: 0.05 });
    tries.answer(found === 'right', calm ? 0 : LAYS + (found === 'right' ? 0 : LOOKS));
  };
  const choose = (next: Choice) => {
    if (!open) return;
    play('click');
    setChoice(next);
    setLaid(null);
  };

  const next = () => tries.goOn(() => {
    const last = at + 1 === bridges.length;
    if (last) finishLevel();
    if (!nextTask()) return false;
    const dealt = last ? deal(level + 1) : bridges;
    const following = dealt[last ? 0 : at + 1]!;
    setBridges(dealt);
    setAt(last ? 0 : at + 1);
    setChoice(nothing(following));
    setStart(nothing(following));
    setTyped(null);
    setLaid(null);
    return true;
  });

  const question = t.task(bridge);
  const sum = sumOf(bridge, choice);
  const empty = 'beams' in choice ? choice.beams.length === 0 : 'count' in choice && (choice.count === 0 || choice.length === 0);
  const again = phase === 'helping' && tried !== null && isSame(choice, tried);
  const outcome = shows ? (finished ? 'right' : null) : rests || phase === 'done' ? laid?.outcome ?? null : null;
  return (
    <PlayArea foot={t.level(level, at + 1, BRIDGES_PER_LEVEL)} scene={<Scene bridge={bridge} view={view} outcome={outcome} sum={sum} label={t.scene(question)} />}>
      <TaskPanel
        tries={tries}
        question={question}
        missed={miss === 'right' ? '' : misses[miss]}
        solved={t.solved(bridge, choice)}
        lesson={lessonFor(bridge, start, language)}
        spoken={t.spoken}
        onNext={next}
      >
        {'off' in choice ? (
          <Keypad value={typed} onChange={(value) => { setTyped(value); setLaid(null); }} onSubmit={(off) => lay({ off })} maxDigits={2} unit="m" submitLabel={t.cut} disabled={!open} />
        ) : (
          <>
            {bridge.kind !== 'carry' && 'stock' in bridge && (
              <div className={styles.stock} role="group" aria-label={t.beams}>
                {bridge.stock.map((length, place) => {
                  const chosen = 'beams' in choice ? choice.beams.includes(place) : choice.length === length;
                  return (
                    <Button
                      key={place}
                      look={chosen ? 'primary' : 'plain'}
                      aria-pressed={chosen}
                      disabled={!open}
                      onClick={() => choose('beams' in choice
                        ? { beams: chosen ? choice.beams.filter((other) => other !== place) : [...choice.beams, place] }
                        : { ...choice, length })}
                    >
                      {length} m
                    </Button>
                  );
                })}
              </div>
            )}
            {'count' in choice ? (
              <div className={styles.count} role="group" aria-label={t.count}>
                <Button aria-label={t.fewer} disabled={!open || choice.count === 0} onClick={() => choose({ ...choice, count: choice.count - 1 })}>−</Button>
                <output className={styles.sum} aria-label={t.chosen}>{sum}</output>
                <Button aria-label={t.more} disabled={!open || choice.count === MOST_EQUAL} onClick={() => choose({ ...choice, count: choice.count + 1 })}>+</Button>
              </div>
            ) : (
              <output className={styles.sum} aria-label={t.chosen}>{sum || '\u00a0'}</output>
            )}
            <Button look="primary" disabled={!open || empty || again} onClick={() => lay(choice)}>{t.lay}</Button>
          </>
        )}
      </TaskPanel>
    </PlayArea>
  );
}

/** The lorry over the bridge. */
function isSame(one: Choice, other: Choice): boolean {
  if ('beams' in one) return 'beams' in other && one.beams.length === other.beams.length && one.beams.every((place) => other.beams.includes(place));
  return 'count' in one && 'count' in other && one.count === other.count && one.length === other.length;
}

const crosses = () => tone({ frequency: 62, to: 88, delay: 0.3, duration: 2.4, shape: 'sawtooth', volume: 0.05 });
