import { describe, expect, it } from 'vitest';
import { choosePractice, createRng, emptyMemory, hasEquations, problemOf, skillOf } from '../../maths';
import type { SkillId } from '../../maths';
import { FURTHEST, helpOn, land, levers, practisedIn, rightAnswer, SHOTS_PER_LEVEL, shotsFor, SKILLS_USED, toShot } from './rules';
import type { LineShot, Shot } from './rules';
import { luckOf } from './simulate';
import { lessonFor, WORDS } from './words';

const one = (skill: SkillId, level: number, seed: number): Shot => {
  const rng = createRng(`${skill}-${seed}`);
  return shotsFor(() => [{ skill, fact: rng.pick([...skillOf(skill).facts.keys()]) }], level, rng, 1)[0]!;
};

/** The highest chance of a blind hit, for each kind. */
const luck = new Map<string, number>();
describe.each([1, 8])('level %i', (level) => {
  it.each(SKILLS_USED)('%s makes shots that can hit, for 1,000 seeds', (skill) => {
    let made = 0;
    for (let seed = 0; seed < 1000; seed += 1) {
      const shot = one(skill, level, seed);
      const name = JSON.stringify(shot);
      if (practisedIn(shot).skill === skill || hasEquations(skill)) made += 1;
      const answer = rightAnswer(shot);
      const right = land(shot, answer);
      if (right.found !== 'hit') throw new Error(name);
      const [first, second] = luckOf(shot);
      if (!(first > 0 && first <= 1 / 8 && second <= 1 / 8)) throw new Error(`${first} ${second} ${name}`);
      const kind = shot.kind === 'line' ? `line to ${shot.max}` : shot.kind;
      luck.set(kind, Math.max(first, luck.get(kind) ?? 0));
      lessonFor(shot, 'nb');
      if (shot.kind === 'line') {
        if (shot.target <= 0 || shot.target >= shot.max || helpOn(shot).some((n) => land(shot, n).found === 'hit') || helpOn(shot).length < 2) throw new Error(name);
        if (land(shot, shot.target - shot.near - 1).found !== 'short' || land(shot, shot.target + shot.near + 1).found !== 'long') throw new Error(name);
        continue;
      }
      if (right.at < shot.from || right.at > shot.to || [shot.target, shot.start, shot.known ?? 0].some((n) => n < 0 || n > FURTHEST) || shot.known === shot.target) throw new Error(name);
      // One too much or too little lands beside the raft, unless close is right.
      const smallest = levers(shot)?.at(-1) ?? 1;
      if (answer % smallest !== 0 && shot.kind === 'round') throw new Error(name);
      if (shot.problem.tolerance > 0) continue;
      for (const wrong of [answer - smallest, answer + smallest]) {
        const { at, found } = land(shot, wrong);
        if (found === 'hit' || (found === 'short') !== at < shot.target || (at >= shot.from && at <= shot.to)) throw new Error(`${wrong} ${name}`);
      }
    }
    expect(made).toBe(1000);
  });
});

it('says how likely a blind shot is', () => {
  const most = [...luck].map(([kind, chance]) => `${kind} ${(100 * chance).toFixed(1)} %`);
  console.log(`Katapulten: a blind first try is right at most ${most.join(', ')}`);
  expect(luck.size).toBe(12);
});

it('gives a new player a full level inside 20, for 1,000 seeds', () => {
  for (let seed = 0; seed < 1000; seed += 1) {
    const rng = createRng(seed);
    const shots = shotsFor((count) => choosePractice({ memory: emptyMemory(), course: { installed: new Set(SKILLS_USED) }, skills: SKILLS_USED, count, rng }), 1, rng);
    expect(shots).toHaveLength(SHOTS_PER_LEVEL);
    expect(shots.every((shot) => (shot.kind === 'line' ? shot.max === 20 : shot.range === 20 && shot.start <= 20 && (shot.known ?? 0) <= 20)), String(seed)).toBe(true);
  }
});

describe('a mistake lands where the numbers say', () => {
  it('winds in more', () => {
    const shot = toShot(problemOf('plus', 8, 7, 'b'))!;
    expect(shot).toMatchObject({ kind: 'more', start: 8, target: 15 });
    expect(land(shot, 4)).toEqual({ at: 12, found: 'short' });
    expect(land(shot, 9)).toEqual({ at: 17, found: 'long' });
  });

  it('lets some out, and never below an empty winch', () => {
    const shot = toShot(problemOf('minus', 14, 5, 'b'))!;
    expect(shot).toMatchObject({ kind: 'less', start: 14, target: 9 });
    expect(land(shot, 2)).toEqual({ at: 12, found: 'long' });
    expect(land(shot, 20)).toEqual({ at: 0, found: 'short' });
  });

  it('turns the crank', () => {
    const shot = toShot(problemOf('divide', 28, 4))!;
    expect(shot).toMatchObject({ kind: 'turns', target: 28 });
    expect(land(shot, 6)).toEqual({ at: 24, found: 'short' });
  });
});

it('hits close to a number on the line, and helps with the middle and the quarters', () => {
  const shot: LineShot = { kind: 'line', practice: { skill: 'line100', fact: 'line100/any' }, target: 37, max: 100, near: 5 };
  expect([31, 32, 42, 43].map((at) => land(shot, at).found)).toEqual(['short', 'hit', 'hit', 'long']);
  expect(helpOn(shot)).toEqual([25, 50, 75]);
  // What is a hit itself is not marked.
  expect(helpOn({ ...shot, target: 50 })).toEqual([25, 75]);
  expect(helpOn({ ...shot, target: 24 })).toEqual([50, 75]);
  expect(WORDS.nb.task(shot)).toBe('Sett siktet der 37 er, og skyt.');
});

it('does not ask for a target at the quay itself', () => {
  expect(toShot(problemOf('minus', 30, 30))).toBeNull();
});

it('still makes a level when nothing fits', () => {
  expect(shotsFor(() => [], 1, createRng('none'))).toHaveLength(SHOTS_PER_LEVEL);
});
