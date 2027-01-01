import { render } from '@testing-library/react';
import type { ComponentType } from 'react';
import { vi } from 'vitest';
import type { GameProps } from '../games/contract';
import type { Practice, Problem } from '../maths';

interface Given {
  /** What the game gets when it asks. */
  problems?: readonly Problem[];
  practice?: readonly Practice[];
  seed?: string;
  level?: number;
}

/** Everything the app gives a game, for the tests of one game. Say what differs. */
export const hostProps = ({ problems = [], practice = problems, seed = 'test', level = 1 }: Given = {}) => ({
  level,
  chooseProblems: vi.fn<GameProps['chooseProblems']>(() => [...problems]),
  choosePractice: vi.fn<GameProps['choosePractice']>(() => [...practice]),
  solveTask: vi.fn<GameProps['solveTask']>(() => ({ kroner: 5, opened: [] })),
  nextTask: vi.fn<GameProps['nextTask']>(() => true),
  finishLevel: vi.fn<GameProps['finishLevel']>(),
  newSeed: vi.fn<GameProps['newSeed']>(() => seed),
  leave: vi.fn<GameProps['leave']>(),
});

/** Opens a game with them. */
export function openGame(Play: ComponentType<GameProps>, given?: Given) {
  const host = hostProps(given);
  render(<Play {...host} />);
  return host;
}
