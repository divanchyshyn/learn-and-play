import { act, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createRng } from '../../maths';
import type { Practice } from '../../maths';
import { progress } from '../../progress';
import { openGame } from '../../test/host';
import { nearestFilling, snap } from './filling';
import type { Put } from './filling';
import { sizeOf } from './flat';
import { formOf, turnOn } from './pieces';
import { isGiven, paintedOf, platesOf, REACH, tasksFor, TASKS_PER_LEVEL, wantedOf } from './rules';
import type { Task, TaskOf } from './rules';
import Play from './Play';

const seed = 'test';
const of = (fact: string): Practice => ({ skill: fact.split('/')[0] as Practice['skill'], fact });
const practice: readonly Practice[] = ['shapes/triangle', 'compose/two-mixed', 'mirror/one-step', 'parts/half-square'].map(of);
const dealt = (...some: readonly Practice[]): Task[] => tasksFor(() => some, 1, createRng(seed));
const press = (name: string | RegExp) => userEvent.click(screen.getByRole('button', { name }));
const line = () => screen.getAllByRole('status')[0]!;

/** Plates that fill the hole, turned and put in place one by one. */
async function fill({ hole, plates }: TaskOf<'compose'>) {
  const puts: Put[] = [];
  for (const put of nearestFilling(hole, plates, [])) {
    await press(new RegExp(`^Plate ${put.plate + 1},`));
    for (let way = plates[put.plate]!.way; way.turn !== put.turn; way = turnOn(way)) await press('Snu');
    // The square that the plate lies best around, as a player would find it.
    const cell = formOf(plates[put.plate]!.id, put).cells.map(([x, y]) => [put.x + x, put.y + y] as const).find((at) => {
      const there = snap(hole, plates, puts, put.plate, put, at);
      return there?.x === put.x && there.y === put.y;
    })!;
    await press(new RegExp(`^Rad ${hole.high - cell[1]}, kolonne ${cell[0] + 1}$`));
    puts.push(put);
  }
}

/** Solves a task as it was made. */
async function solve(task: Task) {
  switch (task.kind) {
    case 'sort': for (const i of wantedOf(task)) await press(new RegExp(`^Plate ${i + 1}\\.`)); break;
    case 'compose': await fill(task); break;
    case 'mirror': {
      const { wide, high, cells } = task.wanted;
      for (const [i, mask] of cells.entries()) {
        const x = i % wide;
        if (mask && !isGiven(task, i)) await press(`Rad ${high - Math.floor(i / wide)}, kolonne ${x + 1 - (task.upright && x >= REACH ? REACH : 0)}`);
      }
      break;
    }
    case 'parts': for (const [plate, count] of paintedOf(task).entries()) for (let i = 0; i < count; i += 1) await press(`Plate ${plate + 1}, del ${i + 1}`); break;
    case 'squares': await userEvent.keyboard(String(sizeOf(task.hole)).padStart(2, '0')); break;
    case 'make': await press(`${platesOf(task)[0]![0]} lang og ${platesOf(task)[0]![1]} høy`);
  }
  await press('Klar');
}

it('plays a whole level: what is right pays, and the next level opens', async () => {
  const tasks = dealt(...practice);
  const { solveTask, finishLevel, nextTask } = openGame(Play, { practice, seed });
  const solved = ['Alle er i kassa.', 'Hullet er tett.', 'De to sidene er like.', 'Halvparten av hver plate er malt.'];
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
  expect(screen.getByText('Legg alle trekantene i kassa.')).toBeVisible();
});

it('takes a plate up again, and hands over one that is right after a miss', async () => {
  const one = of('compose/two-squares');
  const task = dealt(one)[0] as TaskOf<'compose'>;
  const { solveTask } = openGame(Play, { practice: [one], seed });
  const first = nearestFilling(task.hole, task.plates, [])[0]!;
  const other = task.plates.findIndex((_, i) => i !== first.plate);
  expect(screen.getByRole('button', { name: 'Klar' })).toBeDisabled();
  await press(new RegExp(`^Plate ${other + 1},`));
  await userEvent.click(screen.getAllByRole('button', { name: /^Rad \d, kolonne \d$/ })[0]!);
  const inHole = () => screen.queryAllByRole('button', { name: /i hullet$/ });
  expect(inHole().length).toBeGreaterThan(0);
  await userEvent.click(inHole()[0]!);
  expect(inHole()).toHaveLength(0);
  expect(screen.getByRole('button', { name: new RegExp(`^Plate ${other + 1},.*valgt$`) })).toBePressed();
  await userEvent.click(screen.getAllByRole('button', { name: /^Rad \d, kolonne \d$/ })[0]!);
  await press('Klar');
  expect(line()).toHaveTextContent(/Platen som ligger i hullet, er riktig\.$/);
  expect(line().textContent).not.toMatch(/\d/);
  expect(inHole().length).toBeGreaterThan(0);
  // The same once more is not a new answer.
  expect(screen.getByRole('button', { name: 'Klar' })).toBeDisabled();
  expect(solveTask).not.toHaveBeenCalled();
});

it('says too few or too many, never how many, and shows it after the second miss', async () => {
  const one = of('area/small');
  const size = sizeOf((dealt(one)[0] as TaskOf<'squares'>).hole);
  const { solveTask } = openGame(Play, { practice: [one], seed });
  const answer = async (number: number) => {
    await userEvent.keyboard(String(number).padStart(2, '0'));
    await press('Klar');
  };
  await answer(size - 1);
  expect(line()).toHaveTextContent(/^For få\./);
  expect(line().textContent).not.toMatch(/\d/);
  await answer(size + 2);
  expect(line()).toHaveTextContent(new RegExp(`^For mange\\. Slik gjør du det\\. Rad for rad\\. Det er ${size} ruter\\.$`));
  expect(solveTask).toHaveBeenCalledExactlyOnceWith([{ problem: one, how: 'clicked' }]);
});

it('does nothing more when the app takes over', async () => {
  const one = of('area/make');
  const { nextTask, choosePractice } = openGame(Play, { practice: [one], seed });
  nextTask.mockReturnValue(false);
  await solve(dealt(one)[0]!);
  for (let i = 0; i < 2; i += 1) await press('Videre');
  expect(nextTask).toHaveBeenCalledOnce();
  expect(choosePractice).toHaveBeenCalledOnce();
  expect(screen.getByText(/^Platen har \d+ ruter\.$/)).toBeVisible();
});

describe('in English', () => {
  beforeEach(() => act(() => progress.setLanguage('en')));
  afterEach(() => progress.setLanguage('nb'));

  it('shows a mistake, and then the right answer', async () => {
    const one = of('shapes/triangle');
    const task = dealt(one)[0] as TaskOf<'sort'>;
    const { solveTask } = openGame(Play, { practice: [one], seed });
    const wrong = task.plates.findIndex(({ fits }) => !fits);
    await press(new RegExp(`^Plate ${wrong + 1}\\.`));
    await press('Done');
    expect(line()).toHaveTextContent(/The corners are marked\.$/);
    await press(new RegExp(`^Plate ${wrong + 1}\\.`));
    for (const i of wantedOf(task)) await press(new RegExp(`^Plate ${i + 1}\\.`));
    await press('Done');
    expect(screen.getByText('All of them are in the crate.')).toBeVisible();
    expect(solveTask).toHaveBeenCalledExactlyOnceWith([{ problem: one, how: 'helped' }]);
  });
});
