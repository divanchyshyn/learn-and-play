import { describe, expect, it } from 'vitest';
import { chooseProblems, createRng, emptyMemory, makeProblem, problemOf } from '../../maths';
import { FURTHEST, land, levers, SHOTS_PER_LEVEL, shotsFor, SKILLS_USED, toShot } from './rules';

describe('every skill', () => {
  it.each(SKILLS_USED)('%s makes shots that can hit, for 1,000 seeds', (skill) => {
    let made = 0;
    for (let seed = 0; seed < 1000; seed += 1) {
      const problem = makeProblem(skill, createRng(seed));
      const shot = toShot(problem);
      if (!shot) continue;
      made += 1;
      const { answer } = shot.problem;
      const right = land(shot, answer);
      expect(right, `${skill} ${seed}`).toMatchObject({ off: 0, hit: true });
      expect(right.at >= shot.from && right.at <= shot.to, `${skill} ${seed}: lands on the raft`).toBe(true);
      expect([shot.target, shot.start, shot.known ?? 0].every((n) => n >= 0 && n <= FURTHEST), `${skill} ${seed}`).toBe(true);
      expect(shot.known).not.toBe(shot.target);

      // One too much or too little lands beside the raft, unless close is right.
      const smallest = levers(shot)?.at(-1) ?? 1;
      if (shot.problem.tolerance === 0) {
        for (const wrong of [answer - smallest, answer + smallest]) {
          const { at, off, hit } = land(shot, wrong);
          expect(hit).toBe(false);
          expect(off).toBe(at - shot.target);
          expect(at < shot.from || at > shot.to, `${skill} ${seed}: ${wrong} lands beside the raft`).toBe(true);
        }
      }
      if (levers(shot)) expect(answer % smallest).toBe(0);
    }
    expect(made).toBeGreaterThan(900);
  });
});

it('gives a new player a full level inside 20, for 1,000 seeds', () => {
  for (let seed = 0; seed < 1000; seed += 1) {
    const rng = createRng(seed);
    const shots = shotsFor((count) => chooseProblems({ memory: emptyMemory(), course: { installed: new Set(SKILLS_USED) }, skills: SKILLS_USED, count, rng }));
    expect(shots).toHaveLength(SHOTS_PER_LEVEL);
    expect(shots.every((shot) => shot.range === 20 && shot.start <= 20 && (shot.known ?? 0) <= 20), String(seed)).toBe(true);
  }
});

describe('a mistake lands where the numbers say', () => {
  it('winds in more', () => {
    const shot = toShot(problemOf('plus', 8, 7, 'b'))!;
    expect(shot).toMatchObject({ kind: 'more', start: 8, target: 15 });
    expect(land(shot, 4)).toEqual({ at: 12, off: -3, hit: false });
    expect(land(shot, 9)).toEqual({ at: 17, off: 2, hit: false });
  });

  it('lets some out, and never below an empty winch', () => {
    const shot = toShot(problemOf('minus', 14, 5, 'b'))!;
    expect(shot).toMatchObject({ kind: 'less', start: 14, target: 9 });
    expect(land(shot, 2)).toEqual({ at: 12, off: 3, hit: false });
    expect(land(shot, 20)).toEqual({ at: 0, off: -9, hit: false });
  });

  it('turns the crank', () => {
    const shot = toShot(problemOf('divide', 28, 4))!;
    expect(shot).toMatchObject({ kind: 'turns', target: 28 });
    expect(land(shot, 6)).toEqual({ at: 24, off: -4, hit: false });
  });
});

it('does not ask for a target at the quay itself', () => {
  expect(toShot(problemOf('minus', 30, 30))).toBeNull();
});

it('still makes a level when nothing fits', () => {
  expect(shotsFor(() => [problemOf('minus', 30, 30)])).toHaveLength(SHOTS_PER_LEVEL);
});
