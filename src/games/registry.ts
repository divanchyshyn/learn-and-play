import { lazy } from 'react';
import type { ComponentType } from 'react';
import type { GameDefinition, GameProps } from './contract';

export interface Game extends GameDefinition {
  /** The name of the folder, and the address: `/games/<slug>/`. */
  slug: string;
  Component: ComponentType<GameProps>;
  /** It is no part of a shift, and always open. For what is only there in development. */
  outside?: true;
}

type Modules = Record<string, { default: GameDefinition }>;

/** Turns `./bridge/game.ts` modules into games, in the order they are shown. */
export function collectGames(modules: Modules): Game[] {
  return Object.entries(modules)
    .map(([path, module]) => {
      const slug = /([^/]+)\/game\.ts$/.exec(path)?.[1] ?? '';
      if (!/^[a-z][a-z0-9-]*$/.test(slug)) throw new Error(`${path}: name the folder in lower case, such as snakes-and-ladders`);
      return { ...module.default, slug, Component: lazy(module.default.load) };
    })
    .sort((a, b) => a.order - b.order || a.slug.localeCompare(b.slug));
}

/** Every folder here with a `game.ts`. Nothing else has to be edited to add a game. */
export const games: readonly Game[] = collectGames(import.meta.glob<{ default: GameDefinition }>('./*/game.ts', { eager: true }));
