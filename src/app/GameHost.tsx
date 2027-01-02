import { useEffect, useMemo, useState } from 'react';
import type { GameProps } from '../games/contract';
import type { Game } from '../games/registry';
import { useLanguage } from '../language/useLanguage';
import { progress, useProgress } from '../progress';
import { askFor } from '../shift/asked';
import { JobDone } from '../shift/JobDone';
import { activeShift, isOver } from '../shift/rules';
import { canOpen, noteTask } from '../shift/shift';
import { navigate, redirect } from './router';
import { newSeed } from './seed';
import { useTitle } from './useTitle';

const home = () => navigate({ page: 'home' });

const jobIsOver = (): boolean => {
  const shift = activeShift(progress.store.getState().shifts);
  return shift !== null && isOver(shift);
};

/** Runs a game, and connects it to the player's progress and to the job in the shift. */
function Running({ game }: { game: Game }) {
  const { slug, levels, skills, paid, outside, Component } = game;
  const title = game.title[useLanguage()];
  useTitle(title);
  // A game may get fewer levels later, so a saved level can be too high.
  const level = Math.min(useProgress((p) => p.levels[slug] ?? 1), levels);
  const [over, setOver] = useState(false);
  const tools = useMemo<Omit<GameProps, 'level'>>(
    () => ({
      chooseProblems: (count, some = skills) => progress.chooseProblems(some, count, newSeed()),
      choosePractice: (count, some = skills) => progress.choosePractice(some, count, newSeed()),
      solveTask: (solved) => {
        const pay = progress.solveTask(solved, paid);
        noteTask(game, Math.min(progress.levelOf(slug), levels), solved);
        return pay;
      },
      // Here the shift takes over, when the job is done. The game stays as it is behind the message.
      nextTask: () => {
        if (outside || !jobIsOver()) return true;
        setOver(true);
        return false;
      },
      finishLevel: () => progress.reachLevel(slug, Math.min(progress.levelOf(slug) + 1, levels)),
      newSeed,
      leave: home,
    }),
    [game, slug, levels, skills, paid, outside],
  );
  return (
    <>
      <h1 className="visually-hidden">{title}</h1>
      <Component level={level} {...tools} />
      {over && <JobDone onLeave={home} />}
    </>
  );
}

/** A closed place sends the player to the harbour, which says why. It is decided when the game is opened, and not while it runs. */
export function GameHost({ game }: { game: Game }) {
  const [open] = useState(() => canOpen(game));
  useEffect(() => {
    if (open) return;
    // A place in a job that is over is not closed for any reason: the next job is waiting.
    askFor(jobIsOver() ? null : game.slug);
    redirect({ page: 'home' });
  }, [open, game]);
  return open ? <Running game={game} /> : null;
}
