import { act, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createRng } from '../../maths';
import type { Practice } from '../../maths';
import { progress } from '../../progress';
import { openGame } from '../../test/host';
import { answerOf, tasksFor, TASKS_PER_LEVEL } from './rules';
import type { Task } from './rules';
import Play from './Play';

const seed = 'test';
const practice: readonly Practice[] = [
  { skill: 'build', fact: 'build/stairs' }, { skill: 'cubes', fact: 'cubes/two-high' }, { skill: 'views', fact: 'views/all-three' }, { skill: 'volume', fact: 'volume/two-layers' },
];
const dealt = (...some: readonly Practice[]): Task[] => tasksFor(() => some, 1, createRng(seed));
const press = (name: string) => userEvent.click(screen.getByRole('button', { name }));

/** Solves a task as it was made, or puts one container too many or too few. */
async function solve(task: Task, { off = 0, square = 'Rute', ready = 'Klar' } = {}) {
  if (task.kind === 'build' || task.kind === 'views') {
    for (const [i, height] of task.stack.heights.entries()) {
      const key = () => screen.getByRole('button', { name: new RegExp(`^${square} ${i + 1},`) });
      const wanted = i === 8 && off > 0 ? (height + off) % 4 : height;
      // Only what is missing, when there is something from the try before.
      for (let now = Number(key().dataset.height); now < wanted; now += 1) await userEvent.click(key());
    }
  } else await userEvent.keyboard(String(answerOf(task) + off).padStart(2, '0'));
  await press(ready);
}

it('plays a whole level: what is right pays, and the next level opens', async () => {
  const tasks = dealt(...practice);
  const { solveTask, finishLevel, nextTask } = openGame(Play, { practice, seed });
  const solved = ['Det er helt likt.', /^Alle kom med\. Det er \d+\.$/, 'Det stemmer.', /^Det er fullt\. Det er plass til \d+\.$/];
  expect(tasks).toHaveLength(TASKS_PER_LEVEL);
  for (const [i, task] of tasks.entries()) {
    expect(finishLevel).not.toHaveBeenCalled();
    await solve(task);
    expect(screen.getByText(solved[i]!)).toBeVisible();
    expect(solveTask).toHaveBeenLastCalledWith([{ problem: practice[i], how: 'alone' }]);
    await press('Videre');
  }
  expect(solveTask).toHaveBeenCalledTimes(TASKS_PER_LEVEL);
  expect(nextTask).toHaveBeenCalledTimes(TASKS_PER_LEVEL);
  expect(finishLevel).toHaveBeenCalledOnce();
  expect(screen.getByText('Bygg det som er på tegningen.')).toBeVisible();
});

it('keeps what was built after a miss, and helps without the answer', async () => {
  const one = practice[0]!;
  const [task] = dealt(one);
  const { solveTask } = openGame(Play, { practice: [one], seed });
  expect(screen.getByRole('button', { name: 'Klar' })).toBeDisabled();
  await press('Rute 9, høyde 0');
  await press('Klar');
  expect(screen.getAllByRole('status')[0]).toHaveTextContent(/^Det er ikke likt\. Det nederste laget/);
  expect(screen.getByRole('button', { name: 'Rute 9, høyde 1' })).toBeEnabled();
  // The same once more is not a new answer.
  expect(screen.getByRole('button', { name: 'Klar' })).toBeDisabled();
  expect(solveTask).not.toHaveBeenCalled();
  await press('Ta av');
  await press('Rute 9, høyde 1');
  await press('Ta av');
  await solve(task!);
  expect(solveTask).toHaveBeenCalledExactlyOnceWith([{ problem: one, how: 'helped' }]);
});

it('says too few or too many, never how many, and shows it after the second miss', async () => {
  const one = practice[1]!;
  const [task] = dealt(one);
  const { solveTask } = openGame(Play, { practice: [one], seed });
  const answer = answerOf(task as Extract<Task, { kind: 'cubes' }>);
  await solve(task!, { off: -1 });
  const line = screen.getAllByRole('status')[0]!;
  expect(line).toHaveTextContent(/^For få\. Tell lag for lag/);
  expect(line.textContent).not.toMatch(/\d/);
  await solve(task!, { off: 2 });
  expect(line).toHaveTextContent(new RegExp(`^For mange\\. Slik gjør du det\\. .* er ${answer}\\.$`));
  expect(solveTask).toHaveBeenCalledExactlyOnceWith([{ problem: one, how: 'clicked' }]);
});

it('turns the keys with the picture, and back again for the answer', async () => {
  openGame(Play, { practice: [practice[0]!], seed });
  const names = () => within(screen.getByRole('group', { name: 'Rutene' })).getAllByRole('button').map((key) => key.getAttribute('aria-label'));
  const before = names();
  await press('Snu');
  expect(names()).not.toEqual(before);
  await press('Rute 1, høyde 0');
  await press('Klar');
  expect(names()).toEqual(before.with(0, 'Rute 1, høyde 1'));
});

it('does nothing more when the app takes over', async () => {
  const one = practice[3]!;
  const { nextTask, choosePractice } = openGame(Play, { practice: [one], seed });
  nextTask.mockReturnValue(false);
  await solve(dealt(one)[0]!);
  for (let i = 0; i < 2; i += 1) await press('Videre');
  expect(nextTask).toHaveBeenCalledOnce();
  expect(choosePractice).toHaveBeenCalledOnce();
  expect(screen.getByText(/^Det er fullt\./)).toBeVisible();
});

describe('in English', () => {
  beforeEach(() => act(() => progress.setLanguage('en')));
  afterEach(() => progress.setLanguage('nb'));

  it('shows a mistake, and then the right answer', async () => {
    const two = [practice[2]!, practice[3]!];
    const [views, volume] = dealt(...two);
    openGame(Play, { practice: two, seed });
    await userEvent.click(screen.getByRole('button', { name: 'Square 1, height 0' }));
    await userEvent.click(screen.getByRole('button', { name: 'Done' }));
    expect(screen.getAllByRole('status')[0]).toHaveTextContent(/^It does not fit yet\./);
    await solve(views!, { square: 'Square', ready: 'Done' });
    expect(screen.getByText('That is right.')).toBeVisible();
    await userEvent.click(screen.getByRole('button', { name: 'Go on' }));
    await solve(volume!, { off: 1, ready: 'Done' });
    expect(screen.getAllByRole('status')[0]).toHaveTextContent(/^Too many\. One layer: \d rows of \d\.$/);
    await solve(volume!, { ready: 'Done' });
    expect(screen.getByText(/^It is full\. There is room for \d+\.$/)).toBeVisible();
  });
});
