import { fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { createRng } from '../../maths';
import type { Practice } from '../../maths';
import { openGame } from '../../test/host';
import Play from './Play';
import { spotAt, tasksFor } from './rules';
import type { Spot, Task } from './rules';
import { pointName, squareName } from './words';

const of = (skill: Practice['skill'], fact: string): Practice => ({ skill, fact: `${skill}/${fact}` });
/** The tasks the game makes from the same seed. */
const same = (practice: readonly Practice[]): Task[] => tasksFor(() => practice, 1, createRng('test'));
const open = (...practice: Practice[]) => ({ ...openGame(Play, { practice }), tasks: same(practice) });

/** Moves the marker as with the keys, from where it begins. */
async function go(task: Task, to: Spot) {
  const from = task.kind === 'steps' ? spotAt(task, task.boat)! : { x: 0, y: 0 };
  const keys = (count: number, more: string, less: string): string => `{${count > 0 ? more : less}}`.repeat(Math.abs(count));
  await userEvent.keyboard(keys(to.x - from.x, 'ArrowRight', 'ArrowLeft') + keys(to.y - from.y, 'ArrowUp', 'ArrowDown'));
}
const status = () => screen.getAllByRole('status')[0]!;

it('helps when letter and number are swapped, and tells that it was solved with help', async () => {
  const practice = of('grid', 'apart');
  const { solveTask, nextTask, tasks: [task] } = open(practice);
  const swapped = { x: task!.target.y, y: task!.target.x };
  expect(status()).toHaveTextContent(`Senk sonaren i ${squareName(task!.target)}.`);
  await go(task!, swapped);
  await userEvent.keyboard('{Enter}');
  expect(status()).toHaveTextContent(`Det var ikke der. Du valgte ${squareName(swapped)}. Her er ${squareName(task!.target)[0]!}.`);
  expect(solveTask).not.toHaveBeenCalled();
  await go(task!, task!.target);
  await userEvent.click(screen.getByRole('button', { name: 'Senk sonaren' }));
  expect(status()).toHaveTextContent('Vi fant');
  expect(solveTask).toHaveBeenCalledExactlyOnceWith([{ problem: practice, how: 'helped' }]);
  await userEvent.click(screen.getByRole('button', { name: 'Videre' }));
  expect(nextTask).toHaveBeenCalledOnce();
});

it('does it itself after two quick misses, and tells that they were clicks', async () => {
  const practice = of('steps', 'north-east');
  const { solveTask, tasks: [task] } = open(practice);
  for (let i = 0; i < 2; i += 1) {
    await go(task!, { x: task!.target.x, y: task!.target.y - 1 });
    await userEvent.keyboard('{Enter}');
  }
  expect(status()).toHaveTextContent(/^Det var ikke der\. Slik gjør du det\. 1.* (nord|øst)\. 1.* (nord|øst)\.$/);
  expect(screen.getByRole('group', { name: /På kartet:/ })).toBeInTheDocument();
  expect(solveTask).toHaveBeenCalledExactlyOnceWith([{ problem: practice, how: 'clicked' }]);
});

it('takes a press on the chart, and moving the marker is free', async () => {
  const { solveTask, tasks: [task] } = open(of('axes', 'small'));
  const chart = document.querySelector('svg[viewBox^="-0.6"]')!;
  vi.spyOn(chart, 'getBoundingClientRect').mockReturnValue({ left: 0, top: 0, width: 620, height: 620 } as DOMRect);
  const press = ({ x, y }: Spot) => fireEvent.click(chart, { clientX: 60 + 100 * x + 20, clientY: 560 - 100 * y - 20 });
  press({ x: 4, y: 4 });
  expect(screen.getByText('4 bortover, 4 oppover')).toBeInTheDocument();
  press(task!.target);
  expect(solveTask).not.toHaveBeenCalled();
  await userEvent.click(screen.getByRole('button', { name: 'Senk sonaren' }));
  expect(solveTask).toHaveBeenCalledExactlyOnceWith([{ problem: of('axes', 'small'), how: 'alone' }]);
});

it('plays a whole chart in English, and then opens the next level', async () => {
  const device = vi.spyOn(window.navigator, 'language', 'get').mockReturnValue('en-GB');
  const practice = [of('grid', 'far'), of('steps', 'three-legs'), of('distance', 'two-near'), of('axes', 'on-x')];
  const { solveTask, finishLevel, nextTask, tasks } = open(...practice);
  const lines = [/^Lower the sonar at [A-E][1-5]\.$/, /^From the boat: \d \w+, then \d \w+, then \d \w+\.$/, /^Where is the wreck\?/, pointName(tasks[3]!.target)];
  for (const [i, task] of tasks.entries()) {
    expect(status()).toHaveTextContent(lines[i]!);
    await go(task, task.target);
    await userEvent.keyboard('{Enter}');
    expect(status()).toHaveTextContent('We found');
    expect(finishLevel).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole('button', { name: 'Go on' }));
  }
  expect(solveTask.mock.calls).toEqual(practice.map((problem) => [[{ problem, how: 'alone' }]]));
  expect(finishLevel).toHaveBeenCalledOnce();
  expect(nextTask).toHaveBeenCalledTimes(4);
  device.mockReturnValue('nb-NO');
});

it('does nothing more when the app takes over', async () => {
  const { nextTask, finishLevel, choosePractice, tasks: [task] } = open(of('grid', 'near'));
  nextTask.mockReturnValue(false);
  await go(task!, task!.target);
  await userEvent.keyboard('{Enter}');
  for (let i = 0; i < 2; i += 1) await userEvent.click(screen.getByRole('button', { name: 'Videre' }));
  expect(finishLevel).toHaveBeenCalledOnce();
  expect(nextTask).toHaveBeenCalledOnce();
  expect(choosePractice).toHaveBeenCalledOnce();
});
