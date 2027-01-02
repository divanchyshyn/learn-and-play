import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { App } from '../app/App';
import { navigate } from '../app/router';
import type { GameProps } from '../games/contract';
import { collectGames } from '../games/registry';
import { useTries } from '../games/tries';
import type { How } from '../maths';
import { fuelIn, progress } from '../progress';
import { createProgress } from '../progress/store';
import { rewardFor } from './reward';
import { activeShift, newShifts, setLength } from './rules';
import { WORDS } from './words';

/** A game with a button for each way a task can end. */
function Fake({ level, chooseProblems, solveTask, nextTask, leave }: GameProps) {
  const end = (how: How) => {
    solveTask(chooseProblems(1).map((problem) => ({ problem, how })));
    nextTask();
  };
  const tries = useTries({ reading: 0, tell: (how) => solveTask(chooseProblems(1).map((problem) => ({ problem, how }))) });
  return (
    <>
      <p>Level {level}</p>
      <button onClick={() => tries.answer(true, 60)}>Slow</button>
      <button onClick={() => end('alone')}>Right</button>
      <button onClick={() => end('clicked')}>Click</button>
      <button onClick={leave}>Leave</button>
    </>
  );
}
const NAMES = ['Anker', 'Bøye', 'Dokk', 'Kran', 'Line'];
const games = collectGames(Object.fromEntries(NAMES.map((name, order) => [`./place-${order}/game.ts`, {
  default: { title: { nb: name, en: name }, goal: { nb: 'Gjør det.', en: 'Do it.' }, order, skills: ['plus20'], levels: 3, load: () => Promise.resolve({ default: Fake }) } as const,
}])));

const shiftNow = () => activeShift(progress.store.getState().shifts);
const nameOf = (slug: string): string => NAMES[Number(slug.split('-')[1])]!;
const t = WORDS.nb;

async function doJob(user: ReturnType<typeof userEvent.setup>, button: string, times: number): Promise<void> {
  await user.click(screen.getByRole('link', { name: nameOf(shiftNow()!.job.open[0]!) }));
  for (let i = 0; i < times; i += 1) {
    expect(screen.queryByRole('dialog')).toBeNull();
    await user.click(await screen.findByRole('button', { name: button }));
  }
}

beforeEach(() => {
  progress.changeShifts(() => newShifts());
  act(() => navigate({ page: 'home' }));
});

describe('a shift', () => {
  it('goes from job to job, opens the next level, pays once, and then everything is open', async () => {
    const user = userEvent.setup();
    render(<App games={games} />);
    const before = progress.store.getState().kroner;
    for (const job of [1, 2, 3]) {
      expect(screen.getByRole('img', { name: t.job(job, 3) })).toBeVisible();
      const { open } = shiftNow()!.job;
      for (const { slug, title } of games) expect(screen.queryAllByRole('link', { name: title.nb })).toHaveLength(open.includes(slug) ? 1 : 0);
      const level = progress.levelOf(open[0]!);
      await doJob(user, 'Right', 4);
      const message = screen.getByRole('dialog', { name: t.jobDone });
      expect(within(message).getByRole('img', { name: t.tasks(4, 4) })).toBeVisible();
      const go = within(message).getByRole('button', { name: t.toHarbour });
      expect(go).toHaveFocus();
      const earned = progress.store.getState().kroner;
      await user.click(go);
      expect(progress.levelOf(open[0]!)).toBe(level + 1);
      if (job < 3) expect(progress.store.getState().kroner).toBe(earned);
      else {
        const gift = progress.store.getState().kroner - earned;
        expect(gift).toBeGreaterThan(0);
        expect(within(screen.getByRole('main')).getByRole('status')).toHaveTextContent(`${t.shiftDone} ${t.kroner(gift)}`);
      }
    }
    expect(progress.store.getState().kroner).toBeGreaterThan(before);
    for (const { title } of games) expect(screen.getByRole('link', { name: title.nb })).toBeVisible();
    const { weather } = progress.store.getState().shifts;
    await user.click(screen.getByRole('button', { name: t.newShift }));
    expect(shiftNow()!.weather).not.toBe(weather);
    expect(screen.getByRole('img', { name: t.job(1, 3) })).toBeVisible();
  });

  it('goes on to the next job when the player leaves while the scene still shows the last answer', async () => {
    const user = userEvent.setup();
    render(<App games={games} />);
    await doJob(user, 'Right', 3);
    await user.click(screen.getByRole('button', { name: 'Slow' }));
    await user.click(screen.getByRole('button', { name: 'Leave' }));
    expect(shiftNow()!.over).toHaveLength(1);
    expect(screen.getByRole('img', { name: t.job(2, 3) })).toBeVisible();
    await user.click(screen.getByRole('link', { name: nameOf(shiftNow()!.job.open[0]!) }));
    expect(await screen.findByRole('button', { name: 'Right' })).toBeVisible();
  });

  it('ends a job after eight clicks, and waits with the pay until the rest is done', async () => {
    const user = userEvent.setup();
    progress.changeShifts((shifts) => setLength(shifts, { jobs: 2, tasks: 3 }));
    render(<App games={games} />);
    for (let job = 0; job < 2; job += 1) {
      await doJob(user, 'Click', 6);
      await user.click(within(screen.getByRole('dialog', { name: t.later })).getByRole('button', { name: t.toHarbour }));
    }
    expect(within(screen.getByRole('main')).getByRole('status')).toHaveTextContent(`${t.allOpen} ${t.waits}`);
    await user.click(screen.getByRole('link', { name: NAMES[0]! }));
    for (let i = 0; i < 6; i += 1) await user.click(await screen.findByRole('button', { name: 'Right' }));
    const earned = progress.store.getState().kroner;
    await user.click(screen.getByRole('button', { name: 'Leave' }));
    expect(progress.store.getState().kroner).toBeGreaterThan(earned);
    expect(progress.store.getState().shifts).toMatchObject({ unpaid: 0, owed: 0 });
  });

  it('sends a link to a closed place home, and says why', async () => {
    render(<App games={games} />);
    const [slug, reason] = Object.entries(shiftNow()!.job.closed)[0]!;
    act(() => navigate({ page: 'game', slug }));
    await waitFor(() => expect(window.location.pathname).toBe('/'));
    expect(within(screen.getByRole('main')).getByRole('status')).toHaveTextContent(`${nameOf(slug)}: ${t.why[reason]}`);
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: t.closedNow }));
    const list = within(screen.getByRole('dialog', { name: t.closedNow }));
    expect(list.getAllByRole('listitem')).toHaveLength(3);
  });
});

it('gives about three or four tasks, whatever the vehicles are like', () => {
  const save = createProgress(null);
  const kroner = rewardFor(save.store.getState(), []);
  expect(kroner.kind === 'kroner' && kroner.kroner).toBeGreaterThanOrEqual(20);
  save.launchVehicle('tugboat');
  const fuel = rewardFor(save.store.getState(), ['tugboat']);
  expect(fuel).toMatchObject({ kind: 'fuel', vehicle: 'tugboat' });
  expect(fuel.kind === 'fuel' && fuel.ml).toBeGreaterThanOrEqual(1000);
  const before = fuelIn(save.store.getState().vehicles.tugboat);
  save.rewardShift(fuel);
  const state = save.store.getState();
  expect(fuelIn(state.vehicles.tugboat)).toBe(before + (fuel.kind === 'fuel' ? fuel.ml : 0));
  // With a full tank there are kroner instead.
  const full = { ...state, vehicles: { tugboat: { ...state.vehicles.tugboat!, fuel: { ...state.vehicles.tugboat!.fuel!, ml: 30_000 } } } };
  expect(rewardFor(full, ['tugboat']).kind).toBe('kroner');
});
