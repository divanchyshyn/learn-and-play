import { act, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createRng } from '../../maths';
import type { Practice } from '../../maths';
import { progress } from '../../progress';
import { openGame } from '../../test/host';
import { GO_ON_AFTER } from '../tries';
import { tasksFor } from './rules';
import type { FaultTask, NumberTask, RepeatTask, Sign, Task } from './rules';
import { WORDS } from './words';
import Play from './Play';

const REPEAT: Practice = { skill: 'repeat', fact: 'repeat/abc' };
const FAULT: Practice = { skill: 'fault', fact: 'fault/ab' };
const SKIP: Practice = { skill: 'skip2', fact: 'skip2/to-20' };
const seed = 'test';

const first = <T extends Task>(practice: Practice): T => tasksFor(() => [practice], 1, createRng(seed))[0] as T;
const open = (...practice: Practice[]) => openGame(Play, { practice, seed });

const status = () => screen.getAllByRole('status')[0]!;
const button = (name: string | RegExp) => screen.getByRole('button', { name });
const think = () => act(() => new Promise((done) => setTimeout(done, 5100)));
const hoist = async (signs: readonly Sign[], words = WORDS.nb) => {
  for (const sign of signs) await userEvent.click(button(words.hoist(words.signs[sign])));
};
/** The flags that are missing, with the first one wrong. */
const oneWrong = (task: RepeatTask): { right: Sign[]; wrong: Sign[] } => {
  const right = task.gaps.map((i) => task.line[i]!);
  return { right, wrong: [task.locker.find((sign) => sign !== right[0])!, ...right.slice(1)] };
};

it('keeps the flags that are right after a miss, draws a round, and pays half', async () => {
  const task = first<RepeatTask>(REPEAT);
  const { solveTask } = open(REPEAT);
  const { right, wrong } = oneWrong(task);

  expect(button('Send')).toBeDisabled();
  await hoist(wrong);
  await userEvent.click(button('Send'));
  expect(status()).toHaveTextContent('Det passer ikke ennå.');
  expect(screen.getByRole('img', { name: /^Dette går igjen:/ })).toBeVisible();
  // The same again is not a try.
  expect(button('Send')).toBeDisabled();
  expect(solveTask).not.toHaveBeenCalled();

  // Only the wrong one is hoisted again.
  await hoist(right.slice(0, 1));
  await userEvent.click(button('Send'));
  expect(status()).toHaveTextContent('Signalet er riktig!');
  expect(solveTask).toHaveBeenCalledExactlyOnceWith([{ problem: task.practice, how: 'helped' }]);
});

it('takes a flag down again, and goes on to the next level', async () => {
  const tasks = tasksFor(() => [REPEAT, REPEAT, REPEAT, REPEAT], 1, createRng(seed)) as RepeatTask[];
  const { solveTask, finishLevel } = open(REPEAT, REPEAT, REPEAT, REPEAT);
  await userEvent.keyboard('1{Backspace}');
  expect(screen.getByRole('button', { name: 'Ta ned' })).toBeDisabled();
  for (const task of tasks) {
    expect(finishLevel).not.toHaveBeenCalled();
    await userEvent.keyboard(`${task.gaps.map((i) => task.locker.indexOf(task.line[i]!) + 1).join('')}{Enter}`);
    expect(status()).toHaveTextContent('Signalet er riktig!');
    expect(solveTask).toHaveBeenLastCalledWith([{ problem: task.practice, how: 'alone' }]);
    await userEvent.click(button('Videre'));
  }
  expect(finishLevel).toHaveBeenCalledOnce();
});

it('changes the flag that is wrong', async () => {
  const task = first<FaultTask>(FAULT);
  const { solveTask } = open(FAULT);
  await userEvent.click(button(new RegExp(`^Flagg ${task.at + 1}:`)));
  await hoist([task.truth[task.at]!]);
  await userEvent.click(button('Send'));
  expect(status()).toHaveTextContent('Signalet er riktig!');
  expect(solveTask).toHaveBeenCalledExactlyOnceWith([{ problem: task.practice, how: 'alone' }]);
});

it('goes dark on a wrong number, does it itself after the second miss, and pays nothing', async () => {
  const task = first<NumberTask>(SKIP);
  const { solveTask } = open(SKIP);
  const [one, two] = task.hidden.map((i) => task.values[i]!);
  const digits = (n: number) => String(n).padStart(2, '0');

  await think();
  await userEvent.keyboard(`${digits(one!)}${digits(two! + 1)}{Enter}`);
  expect(status()).toHaveTextContent('Det passer ikke ennå.');
  const help = screen.getByRole('img', { name: /^Fra \d+ til \d+ er det/ });
  for (const n of [one, two]) expect(help.getAttribute('aria-label')!.match(/\d+/g)).not.toContain(String(n));
  // The number that is right stays, and the other is set again.
  const [left, right] = [screen.getByRole('group', { name: 'Første tall' }), screen.getByRole('group', { name: 'Andre tall' })];
  expect(within(left).getAllByRole('button', { name: 'Tierne opp' })[0]).toBeDisabled();

  await think();
  await userEvent.click(within(right).getByRole('button', { name: 'Enerne opp' }));
  await userEvent.click(button('Send'));
  expect(status()).toHaveTextContent('Slik gjør du det.');
  expect(solveTask).toHaveBeenCalledExactlyOnceWith([{ problem: task.practice, how: 'shown' }]);
  expect(screen.getByRole('img', { name: `Tallene er ${task.values.join(', ')}.` })).toBeVisible();
  await act(() => new Promise((done) => setTimeout(done, (GO_ON_AFTER + 0.2) * 1000)));
  await userEvent.click(button('Videre'));
  expect(screen.getByText('Nivå 1, signal 1 av 4')).toBeVisible();
}, 30_000);

it('does nothing more when the app takes over', async () => {
  const task = first<FaultTask>(FAULT);
  const { nextTask } = open(FAULT);
  nextTask.mockReturnValue(false);
  await userEvent.click(button(new RegExp(`^Flagg ${task.at + 1}:`)));
  await hoist([task.truth[task.at]!]);
  await userEvent.click(button('Send'));
  await userEvent.click(button('Videre'));
  expect(nextTask).toHaveBeenCalledOnce();
  expect(status()).toHaveTextContent('Signalet er riktig!');
});

describe('in English', () => {
  beforeEach(() => act(() => progress.setLanguage('en')));
  afterEach(() => progress.setLanguage('nb'));

  it('shows a mistake, and then the right answer', async () => {
    const task = first<RepeatTask>(REPEAT);
    open(REPEAT);
    const { right, wrong } = oneWrong(task);
    await hoist(wrong, WORDS.en);
    await userEvent.click(button('Send'));
    expect(status()).toHaveTextContent('It does not fit yet.');
    expect(screen.getByRole('img', { name: /^This repeats:/ })).toBeVisible();
    await hoist(right.slice(0, 1), WORDS.en);
    await userEvent.click(button('Send'));
    expect(status()).toHaveTextContent('The signal is right!');
  });
});
