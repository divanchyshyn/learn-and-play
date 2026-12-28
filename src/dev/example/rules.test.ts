import { expect, it } from 'vitest';
import { createRng, isRight, makeProblem, problemOf } from '../../maths';
import game from './game';
import { offBy, toPipe } from './rules';

it('makes a pipe that can be finished, for 1,000 seeds per skill', () => {
  for (const skill of game.skills) {
    for (let seed = 0; seed < 1000; seed += 1) {
      const { gap, laid, problem } = toPipe(makeProblem(skill, createRng(seed)));
      const piece = gap - laid;
      expect(piece > 0 && laid > 0 && gap <= 100 && isRight(problem, piece), `${skill} ${seed}`).toBe(true);
    }
  }
});

it('says how far off a piece is', () => {
  const pipe = toPipe(problemOf('plus', 6, 9, 'b'));
  expect(pipe).toMatchObject({ gap: 15, laid: 6 });
  expect(offBy(pipe, 7)).toBe(-2);
});
