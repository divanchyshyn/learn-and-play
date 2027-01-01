import { useState } from 'react';
import type { GameProps } from '../../games/contract';
import { MISSES } from '../../games/misses';
import { TaskPanel } from '../../games/TaskPanel';
import { useTries } from '../../games/tries';
import { useLanguage, useWords } from '../../language/useLanguage';
import { lessonOf } from '../../teach';
import { hasWebGL } from '../../three';
import { Keypad, play, PlayArea, useReducedMotion } from '../../ui';
import { offBy, PIPES_PER_LEVEL, READING, toPipe } from './rules';
import type { Pipe } from './rules';
import { LOWERED, Scene } from './Scene';
import { WORDS } from './words';

/** The smallest complete game: it shows every part of the contract, and the two tries. */
export default function Play({ level, chooseProblems, solveTask, finishLevel, nextTask }: GameProps) {
  const t = useWords(WORDS);
  const misses = useWords(MISSES);
  const language = useLanguage();
  const calm = useReducedMotion() || !hasWebGL();
  const deal = (): Pipe[] => chooseProblems(PIPES_PER_LEVEL).map(toPipe);
  const [pipes, setPipes] = useState(deal);
  const [at, setAt] = useState(0);
  const [typed, setTyped] = useState<number | null>(null);
  const [placed, setPlaced] = useState<number | null>(null);

  const pipe = pipes[at]!;
  const { problem } = pipe;
  const tries = useTries({
    reading: READING,
    // Once for each task, when its end is seen.
    tell: (how) => {
      solveTask([{ problem, how }]);
      if (how === 'alone' || how === 'helped') play('coins');
    },
  });

  const place = (piece: number) => {
    setPlaced(piece);
    setTyped(null);
    // The crane needs a moment to lower the piece. Only then is it seen whether it fits.
    tries.answer(offBy(pipe, piece) === 0, calm ? 0 : LOWERED);
  };

  const next = () => tries.goOn(() => {
    const last = at + 1 === pipes.length;
    if (last) finishLevel();
    if (!nextTask()) return false;
    if (last) setPipes(deal());
    setAt(last ? 0 : at + 1);
    setPlaced(null);
    return true;
  });

  return (
    <PlayArea
      foot={t.level(level)}
      scene={<Scene gap={pipe.gap} laid={pipe.laid} piece={placed} shown={tries.phase === 'showing' ? problem.answer : null} calm={calm} label={t.scene(pipe.gap, pipe.laid)} />}
    >
      <TaskPanel
        tries={tries}
        question={t.task(pipe.gap, pipe.laid)}
        missed={placed !== null && offBy(pipe, placed) < 0 ? misses.short : misses.long}
        solved={t.solved}
        spoken={t.spoken}
        lesson={lessonOf(problem, language)}
        onNext={next}
      >
        <Keypad value={typed} onChange={setTyped} onSubmit={place} maxDigits={3} unit="m" disabled={!tries.open} />
      </TaskPanel>
    </PlayArea>
  );
}
