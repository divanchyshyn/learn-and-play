import { act, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createRng } from '../../maths';
import type { Practice } from '../../maths';
import { progress } from '../../progress';
import { openGame } from '../../test/host';
import Play from './Play';
import { behind, inDaytime, isSet, tasksFor } from './rules';
import type { Task } from './rules';

const seed = 'test';
const practice: readonly Practice[] = [
  { skill: 'halfHours', fact: 'halfHours/3' }, { skill: 'minutes', fact: 'minutes/digital-minute' }, { skill: 'duration', fact: 'duration/within-hour' }, { skill: 'duration', fact: 'duration/over-hour' },
];
const dealt = (...some: readonly Practice[]): Task[] => tasksFor(() => some, createRng(seed));
const press = (name: string | RegExp) => userEvent.click(screen.getByRole('button', { name }));

/** Turns the hands, or the wheels, from where they are to the answer, with so many steps too far. */
async function solve(task: Task, { off = 0, hour = 'time', ready = 'Klar', from = 0 } = {}) {
  if (isSet(task)) {
    let left = (((task.target - (from || inDaytime(task.start))) % 720) + 720) % 720;
    left += off * task.step;
    while (left >= 60) {
      await press(`+ 1 ${hour}`);
      left -= 60;
    }
    for (const step of task.step === 1 ? [5, 1] : [task.step]) while (left >= step) {
      await press(`+ ${step} min`);
      left -= step;
    }
  } else {
    // The wheels keep what was set.
    const keys = screen.getAllByRole('button', { name: /^(Opp|Up)$/ });
    const wheels = screen.getAllByRole('status', { hidden: true }).filter((element) => element.tagName === 'OUTPUT');
    const now = wheels.map((wheel) => Number(wheel.textContent!.match(/\d+/)![0]));
    const lasts = task.lasts + off * 5;
    for (let i = 0; i < (Math.floor(lasts / 60) - now[0]! + 6) % 6; i += 1) await userEvent.click(keys[0]!);
    for (let i = 0; i < (((lasts % 60) - now[1]! + 60) % 60) / 5; i += 1) await userEvent.click(keys[1]!);
  }
  await press(ready);
}

beforeEach(() => progress.store.setState({ language: null }));

describe('the ferry clock', () => {
  it('plays a whole level: what is right pays, and the next level opens', async () => {
    const tasks = dealt(...practice);
    const { solveTask, finishLevel, nextTask } = openGame(Play, { practice, seed });
    for (const task of tasks) {
      expect(screen.getByRole('button', { name: 'Klar' })).toBeDisabled();
      await solve(task);
      expect(screen.getAllByRole('status')[0]).toHaveTextContent(/^Riktig/);
      expect(solveTask).toHaveBeenLastCalledWith([{ problem: task.practice, how: 'alone' }]);
      await press('Videre');
    }
    expect(solveTask).toHaveBeenCalledTimes(4);
    expect(nextTask).toHaveBeenCalledTimes(4);
    expect(finishLevel).toHaveBeenCalledOnce();
  }, 30_000);

  it('keeps the hands after a miss, says which way and helps', async () => {
    const one = practice[0]!;
    const [task] = dealt(one);
    const { solveTask } = openGame(Play, { practice: [one], seed });
    await solve(task!, { off: 1 });
    expect(screen.getAllByRole('status')[0]).toHaveTextContent(/^For (tidlig|sent)\./);
    expect(screen.getByRole('img', { name: /halvveis/ })).toBeInTheDocument();
    expect(solveTask).not.toHaveBeenCalled();
    // From one step too far, the rest of the way round.
    await solve(task!, { from: (task as { target: number }).target + 30 });
    expect(solveTask).toHaveBeenCalledWith([{ problem: one, how: 'helped' }]);
  });

  it('shows how after two misses, on how long it is too', async () => {
    const until = Array.from({ length: 50 }, (_, i) => `until-${i}`).find((name) => tasksFor(() => [practice[2]!], createRng(name))[0]!.kind === 'until')!;
    const task = tasksFor(() => [practice[2]!], createRng(until))[0]!;
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const { solveTask } = openGame(Play, { practice: [practice[2]!], seed: until });
    await solve(task, { off: 1 });
    expect(screen.getAllByRole('status')[0]).toHaveTextContent(/^For langt\./);
    await solve(task, { off: 2 });
    expect(screen.getAllByRole('status')[0]).toHaveTextContent(/Slik gjør du det\./);
    expect(solveTask).toHaveBeenCalledWith([{ problem: practice[2], how: expect.stringMatching(/shown|clicked/) }]);
    await act(() => vi.advanceTimersByTimeAsync(6000));
    await press('Videre');
    vi.useRealTimers();
  });

  it('does nothing more when the host takes over', async () => {
    const one = practice[0]!;
    const [task] = dealt(one);
    const host = openGame(Play, { practice: [one], seed });
    host.nextTask.mockReturnValue(false);
    await solve(task!);
    await press('Videre');
    expect(host.nextTask).toHaveBeenCalledOnce();
    expect(host.choosePractice).toHaveBeenCalledOnce();
    expect(screen.getByRole('button', { name: 'Videre' })).toBeInTheDocument();
  });

  it('plays in English', async () => {
    progress.store.setState({ language: 'en' });
    const one = practice[0]!;
    const [task] = dealt(one);
    openGame(Play, { practice: [one], seed });
    expect(screen.getByText(/^Set the clock to half past \d+\.$/)).toBeVisible();
    await solve(task!, { hour: 'hour', ready: 'Done' });
    expect(screen.getByText('Right. The barrier opens, and the ferry leaves.')).toBeVisible();
    expect(behind(0, 0)).toBe(0);
  });
});
