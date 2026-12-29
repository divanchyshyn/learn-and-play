import { expect, it } from 'vitest';
import { collectGames } from '../games/registry';
import type { GameDefinition } from '../games/contract';
import { SKILLS, TOPICS } from '../maths';
import { PAINTS } from '../vehicles/paints';
import { vehicles } from '../vehicles/registry';
import type { Text } from '.';

const games = collectGames(import.meta.glob<{ default: GameDefinition }>('../games/*/game.ts', { eager: true }));
const names: [string, Text][] = [
  ...games.flatMap(({ slug, title, goal }): [string, Text][] => [[slug, title], [`${slug} goal`, goal]]),
  ...SKILLS.map(({ id, name }): [string, Text] => [id, name]),
  ...Object.entries(TOPICS),
  ...PAINTS.map(({ id, name }): [string, Text] => [id, name]),
  ...vehicles.flatMap(({ slug, title, words, parts }): [string, Text][] => [
    [slug, title], ...Object.entries(words),
    ...parts.flatMap(({ id, name, done, pieces }): [string, Text][] => [[`${slug} ${id}`, name], [`${slug} ${id} done`, done], [`${slug} ${id} pieces`, pieces.name]]),
  ]),
];

it.each(names)('%s has a name in both languages', (_, { nb, en }) => {
  expect(nb.trim()).not.toBe('');
  expect(en).toMatch(/^[\w ,.'-]+$/);
});
