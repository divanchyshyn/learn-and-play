/** Only in development and in the demo. Nothing in this folder reaches the site. */
import { collectGames } from '../games/registry';
import type { Game } from '../games/registry';
import example from './example/game';

export { DevPage } from './DevPage';
export { EarnKroner } from './EarnKroner';

export const games = collectGames({ './example/game.ts': { default: example } }).map((game): Game => ({ ...game, outside: true }));
