import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, it, vi } from 'vitest';
import type { GameProps } from '../games/contract';
import { collectGames } from '../games/registry';
import { progress } from '../progress';
import { setLength } from '../shift/rules';
import { App } from './App';
import { navigate } from './router';

function Fake({ level, chooseProblems, solveTask, finishLevel, leave }: GameProps) {
  const solve = () => {
    solveTask(chooseProblems(2).map((problem) => ({ problem, how: 'alone' })));
    finishLevel();
  };
  return (
    <>
      <p>Level {level}</p>
      <button onClick={solve}>Solve</button>
      <button onClick={leave}>Leave</button>
    </>
  );
}

const fake = { title: { nb: 'Brua', en: 'Bridge' }, goal: { nb: 'Bygg brua.', en: 'Build the bridge.' }, order: 1, skills: ['plus20'], levels: 2, load: () => Promise.resolve({ default: Fake }) } as const;
const broken = { ...fake, title: { nb: 'Ødelagt', en: 'Broken' }, order: 2, load: () => Promise.reject(new Error('gone')) };
const games = collectGames({ './broken/game.ts': { default: broken }, './bridge/game.ts': { default: fake } });

// The games of a shift are in `src/shift/shift.test.tsx`.
beforeEach(() => progress.changeShifts((shifts) => setLength(shifts, { jobs: 0 })));

it('opens a game, pays, moves up to the last level and goes back', async () => {
  const user = userEvent.setup();
  render(<App games={games} />);
  await user.click(screen.getByRole('link', { name: /Brua/ }));
  expect(window.location.pathname).toBe('/games/bridge/');
  await user.click(await screen.findByRole('button', { name: 'Solve' }));
  expect(document.title).toBe('Brua – Lek og lær');
  expect(screen.getByText('Level 2')).toBeVisible();
  expect(screen.getByRole('banner')).toHaveTextContent('30 kr');
  await user.click(screen.getByRole('button', { name: 'Solve' }));
  expect(screen.getByText('Level 2')).toBeVisible();
  expect(progress.levelOf('bridge')).toBe(2);

  await user.click(screen.getByRole('button', { name: 'Leave' }));
  expect(screen.getByRole('heading', { name: 'Basen' })).toBeVisible();
});

it('follows the back button of the browser', async () => {
  render(<App games={games} />);
  act(() => navigate({ page: 'workshop' }));
  expect(await screen.findByRole('heading', { name: 'Verkstedet' })).toBeVisible();
  act(() => window.history.back());
  await waitFor(() => expect(screen.getByRole('heading', { name: 'Basen' })).toBeVisible());
});

it('shows a way on when a game cannot be loaded, and only there', async () => {
  const quiet = vi.spyOn(console, 'error').mockImplementation(() => undefined);
  render(<App games={games} />);
  act(() => navigate({ page: 'game', slug: 'broken' }));
  expect(await screen.findByRole('button', { name: 'Prøv igjen' })).toBeVisible();
  act(() => navigate({ page: 'home' }));
  expect(screen.getByRole('heading', { name: 'Basen' })).toBeVisible();
  quiet.mockRestore();
});

it('sorts games and refuses a folder name that cannot be an address', () => {
  expect(games.map(({ slug }) => slug)).toEqual(['bridge', 'broken']);
  expect(() => collectGames({ './My Game/game.ts': { default: fake } })).toThrow(/lower case/);
});
