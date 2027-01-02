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
import { Button, Keypad, noise, PlayArea, tone, useReducedMotion } from '../../ui';
import { afterMiss, deliver, ordersFor, ORDERS_PER_LEVEL, practisedIn, rightAnswer } from './rules';
import type { Answer, Order, Outcome } from './rules';
import { Scene, WEIGHS } from './Scene';
import { lessonFor, sumOf, WORDS } from './words';
import styles from './Play.module.css';

/** So long a miss is looked at before the help comes and the wrong fish go back. */
const LOOKS = 1.1;
/** Seconds between two fish when the game does it. */
const EACH = 1.5;
const READING = 3.5;

const NONE: Answer = [];

/** Make the scale right: catch what is missing, let go what is too much, or make two sides weigh the same. */
export default function Play({ level, choosePractice, solveTask, finishLevel, nextTask, newSeed }: GameProps) {
  const t = useWords(WORDS);
  const misses = useWords(MISSES);
  const language = useLanguage();
  const calm = useReducedMotion() || !hasWebGL();
  const deal = (at: number): Order[] => ordersFor((count) => choosePractice(count), at, createRng(newSeed()));
  const [orders, setOrders] = useState(() => deal(level));
  const [at, setAt] = useState(0);
  const [trip, setTrip] = useState(1);
  const order = orders[at]!;
  const [answer, setAnswer] = useState<Answer>(NONE);
  const [typed, setTyped] = useState<number | null>(null);
  /** The last weighing, and whether the scale has come to rest. */
  const [weighed, setWeighed] = useState<Outcome | null>(null);
  const [rests, setRests] = useState(false);
  const [miss, setMiss] = useState<Outcome>('little');
  /** What hangs there when the second try begins. */
  const [start, setStart] = useState<Answer>(NONE);
  /** What missed, when all of it hangs there still. The same once more would only spend the last try. */
  const [tried, setTried] = useState<Answer | null>(null);

  const tries = useTries({
    reading: READING,
    tell: (how) => {
      const filled = how === 'alone' || how === 'helped' ? answer : rightAnswer(order, answer);
      solveTask(practisedIn(order, filled).map((problem) => ({ problem, how })));
      if (how === 'alone' || how === 'helped') tone({ frequency: 58, to: 84, delay: 0.9, duration: 2, shape: 'sawtooth', volume: 0.05 });
    },
  });
  const { phase, open, busy } = tries;

  const [was, setWas] = useState<Phase>(phase);
  if (was !== phase) {
    setWas(phase);
    if (phase === 'helping') {
      const stays = afterMiss(order, answer);
      setStart(stays);
      setAnswer(stays);
      setTried(isSame(stays, answer) ? stays : null);
      if (!calm) setWeighed(null);
    }
  }

  useEffect(() => {
    if (!weighed || rests) return;
    const wait = setTimeout(() => setRests(true), calm ? 0 : WEIGHS * 1000);
    return () => clearTimeout(wait);
  }, [weighed, rests, calm]);

  // The game does it: what was right stays, and the rest comes one by one.
  const right = phase === 'showing' ? rightAnswer(order, answer) : NONE;
  const kept = order.kind === 'release' ? 0 : right.filter((i) => answer.includes(i)).length;
  const step = useSteps(phase === 'showing', right.length - kept, calm ? 0 : EACH);
  const finished = phase === 'showing' && step === right.length - kept;
  const seen = phase === 'showing' ? right.slice(0, kept + step) : answer;
  const outcome = phase === 'showing' ? (finished ? 'right' : null) : rests || phase === 'done' ? weighed : null;

  const again = phase === 'helping' && tried !== null && isSame(answer, tried);
  const weigh = (given: Answer) => {
    if (!open) return;
    const found = deliver(order, given);
    setAnswer(given);
    setTyped(null);
    setWeighed(found);
    setRests(false);
    if (found !== 'right') setMiss(found);
    tone({ frequency: 420, to: 380, duration: 0.5, shape: 'triangle', volume: 0.04 });
    tries.answer(found === 'right', calm ? 0 : WEIGHS + (found === 'right' ? 0 : LOOKS));
  };

  const press = (fish: number) => {
    if (!open || order.kind === 'release') return;
    const back = answer.includes(fish);
    noise({ frequency: 700, delay: calm ? 0 : 0.4, duration: 0.3, volume: 0.12, sharpness: 0.6 });
    tone({ frequency: back ? 300 : 200, to: back ? 200 : 300, duration: 0.5, shape: 'triangle', volume: 0.04 });
    setAnswer(back ? answer.filter((other) => other !== fish) : [...answer, fish]);
    setWeighed(null);
  };

  const next = () => tries.goOn(() => {
    const last = at + 1 === orders.length;
    if (last) finishLevel();
    if (!nextTask()) return false;
    if (last) setOrders(deal(level + 1));
    setAt(last ? 0 : at + 1);
    setTrip(trip + 1);
    setAnswer(NONE);
    setStart(NONE);
    setTyped(null);
    setWeighed(null);
    return true;
  });

  const question = t.task(order);

  return (
    <PlayArea
      foot={t.level(level, at + 1, ORDERS_PER_LEVEL)}
      scene={<Scene order={order} trip={trip} answer={seen} outcome={outcome} weighing={busy && !rests} leaves={phase === 'done'} onFish={press} label={t.scene(question)} />}
    >
      <TaskPanel
        tries={tries}
        question={question}
        missed={missedWords(miss, misses)}
        solved={t.solved(order, answer)}
        lesson={lessonFor(order, start, language)}
        spoken={(line) => t.spoken(line === question ? t.asks(order) : line)}
        onNext={next}
      >
        {order.kind === 'release' ? (
          <Keypad value={typed} onChange={setTyped} onSubmit={(number) => weigh([number])} maxDigits={2} unit={t.unit} submitLabel={t.release} disabled={!open} />
        ) : (
          <>
            <div className={styles.fish} role="group" aria-label={t.fish}>
              {order.fish.map((weight, i) => (
                <Button key={i} look={answer.includes(i) ? 'primary' : 'plain'} aria-pressed={answer.includes(i)} disabled={!open} onClick={() => press(i)}>
                  {weight} kg
                </Button>
              ))}
            </div>
            <output className={styles.sum} aria-label={t.caught}>{sumOf(order, answer) || '\u00a0'}</output>
            <Button look="primary" disabled={!open || answer.length === 0 || again} onClick={() => weigh(answer)}>
              {order.kind === 'off' ? t.off : order.kind === 'balance' ? t.weigh : t.deliver}
            </Button>
          </>
        )}
      </TaskPanel>
    </PlayArea>
  );
}

const isSame = (one: Answer, other: Answer): boolean => one.length === other.length && one.every((i) => other.includes(i));

const missedWords = (outcome: Outcome, misses: (typeof MISSES)['nb']): string =>
  ({ little: misses.little, much: misses.much, left: misses.fits, more: misses.few, right: '' })[outcome];
