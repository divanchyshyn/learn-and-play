import { expect, it } from 'vitest';
import { parsePath, pathOf } from './route';

it.each([
  ['/', { page: 'home' }],
  ['/workshop/', { page: 'workshop' }],
  ['/workshop', { page: 'workshop' }],
  ['/grown-ups/', { page: 'grown-ups' }],
  ['/games/snakes-and-ladders/', { page: 'game', slug: 'snakes-and-ladders' }],
  ['/drive/tugboat/', { page: 'drive', slug: 'tugboat' }],
  ['/drive/', { page: 'not-found' }],
  ['/games/', { page: 'not-found' }],
  ['/games/Rover/', { page: 'not-found' }],
  ['/games/rover/more/', { page: 'not-found' }],
  ['/account/', { page: 'not-found' }],
] as const)('reads %s', (path, route) => {
  expect(parsePath(path)).toEqual(route);
});

it.each(['/', '/workshop/', '/grown-ups/', '/games/rover/', '/drive/tugboat/', '/dev/'])('writes %s back the same', (path) => {
  const route = parsePath(path);
  if (route.page === 'not-found') throw new Error('unknown');
  expect(pathOf(route)).toBe(path);
});
