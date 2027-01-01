import { useMemo } from 'react';
import type { GameProps } from '../games/contract';
import type { Game } from '../games/registry';
import { useLanguage } from '../language/useLanguage';
import { progress, useProgress } from '../progress';
import { navigate } from './router';
import { newSeed } from './seed';
import { useTitle } from './useTitle';

/** Runs a game, and connects it to the player's progress. */
export function GameHost({ game }: { game: Game }) {
  const { slug, levels, skills, paid, Component } = game;
  const title = game.title[useLanguage()];
  useTitle(title);
  // A game may get fewer levels later, so a saved level can be too high.
  const level = Math.min(useProgress((p) => p.levels[slug] ?? 1), levels);
  const tools = useMemo<Omit<GameProps, 'level'>>(
    () => ({
      chooseProblems: (count, some = skills) => progress.chooseProblems(some, count, newSeed()),
      choosePractice: (count, some = skills) => progress.choosePractice(some, count, newSeed()),
      solveTask: (solved) => progress.solveTask(solved, paid),
      // Nothing takes over from a game yet. A shift will, when a job is done.
      nextTask: () => true,
      finishLevel: () => progress.reachLevel(slug, Math.min(progress.levelOf(slug) + 1, levels)),
      newSeed,
      leave: () => navigate({ page: 'home' }),
    }),
    [slug, levels, skills, paid],
  );
  return (
    <>
      <h1 className="visually-hidden">{title}</h1>
      <Component level={level} {...tools} />
    </>
  );
}
