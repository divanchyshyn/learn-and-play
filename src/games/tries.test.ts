import { describe, expect, it } from 'vitest';
import type { How } from '../maths';
import { afterAnswer, Clock, howItEnds, isOver, phaseOf, startCourse } from './tries';

const READING = 3;
const SLOW = 8;
const QUICK = 1;
/** A task with these answers, each right or wrong and after so many seconds. */
const play = (answers: readonly (readonly [boolean, number])[], tries = 2) =>
  answers.reduce((course, [right, seconds]) => afterAnswer(course, right, seconds, READING), startCourse(tries));

it.each<[string, readonly (readonly [boolean, number])[], How | null]>([
  ['right at once', [[true, SLOW]], 'alone'],
  ['right and quick is simply right', [[true, QUICK]], 'alone'],
  ['right at the second try', [[false, SLOW], [true, SLOW]], 'helped'],
  ['a click, and then a thought', [[false, QUICK], [true, SLOW]], 'helped'],
  ['two thoughts that miss', [[false, SLOW], [false, SLOW]], 'shown'],
  ['a click and a thought that miss', [[false, QUICK], [false, SLOW]], 'shown'],
  ['a thought and a click that miss', [[false, SLOW], [false, QUICK]], 'shown'],
  ['only clicks', [[false, QUICK], [false, QUICK]], 'clicked'],
  ['left after a thought', [[false, SLOW]], 'shown'],
  ['left after a click', [[false, QUICK]], 'clicked'],
  ['left before anything', [], null],
])('ends: %s', (_, answers, how) => {
  expect(howItEnds(play(answers))).toBe(how);
});

describe('a course', () => {
  it('has as many tries as the game says', () => {
    const miss = [false, SLOW] as const;
    expect([0, 1, 2, 3].map((count) => phaseOf(play(Array(count).fill(miss), 3)))).toEqual(['asking', 'helping', 'helping', 'showing']);
    expect(phaseOf(play([miss], 1))).toBe('showing');
  });

  it('never changes after its end', () => {
    for (const course of [play([[true, SLOW]]), play([[false, SLOW], [false, SLOW]])]) {
      expect(isOver(course)).toBe(true);
      expect(afterAnswer(course, true, SLOW, READING)).toBe(course);
      expect(afterAnswer(course, false, QUICK, READING)).toBe(course);
    }
  });
});

it('counts only the time the clock runs', () => {
  const clock = new Clock();
  clock.run(1000);
  clock.run(1500);
  clock.stop(2000);
  expect(clock.seconds(9000)).toBe(1);
  clock.run(9000);
  expect(clock.seconds(10_500)).toBe(2.5);
  clock.reset();
  expect(clock.seconds(20_000)).toBe(0);
});
