import { describe, expect, it } from 'vitest';
import { createRng, skillOf } from '../../maths';
import type { Practice, SkillId } from '../../maths';
import { picturesOf } from './lessons';
import {
  APART, behind, isRightLength, isRightTime, isSet, keyOf, LENGTHS, luck, MINUTE_STEP, MOST_HOURS, onDial, partsOf, READING, ROUND, secondLuck, SKILLS, startsFor, tasksFor,
} from './rules';
import type { Task } from './rules';
import { figuresSpoken, handsSaid, inFigures, inWords, lengthShort, lengthSpoken } from './time';
import { WORDS } from './words';

const SEEDS = 1000;
const factsOf = (skill: SkillId): Practice[] => [...skillOf(skill).facts.keys()].map((fact) => ({ skill, fact }));
const one = (practice: Practice, seed: number): Task => tasksFor(() => [practice], createRng(seed))[0]!;

describe.each(SKILLS)('%s', (skill) => {
  const tasks = factsOf(skill).flatMap((practice) => Array.from({ length: SEEDS }, (_, seed) => one(practice, seed)));

  it('asks what can be done with the controls, and accepts the answer', () => {
    for (const task of tasks) {
      if (isSet(task)) {
        // Reachable from the start by hours and by the smallest step.
        expect(task.target % task.step).toBe(0);
        expect(task.start % task.step).toBe(0);
        expect(isRightTime(task, task.target)).toBe(true);
        // Before and after noon look the same.
        expect(isRightTime(task, task.target + ROUND)).toBe(true);
        expect(isRightTime(task, task.target - ROUND * 2)).toBe(true);
        expect(isRightTime(task, task.target + task.step)).toBe(false);
        if (task.kind === 'arrives') expect(task.target).toBe(onDial(task.from + task.lasts));
        if (task.kind === 'digital') expect(task.target).toBe(onDial(task.at));
        if (task.kind === 'words' && task.moved) expect(task.target).toBe(onDial((task.moved.from + task.moved.by) * 60));
      } else {
        expect(task.to - task.from).toBe(task.lasts);
        expect(task.lasts % MINUTE_STEP).toBe(0);
        expect(task.lasts).toBeLessThan((MOST_HOURS + 1) * 60);
        expect(task.lasts).not.toBe(10);
        expect(task.lasts).toBeGreaterThan(0);
        expect(isRightLength(task, task.lasts)).toBe(true);
        expect(isRightLength(task, task.lasts + MINUTE_STEP)).toBe(false);
      }
      expect(READING[task.kind]).toBeGreaterThanOrEqual(3);
    }
  });

  it('starts the clock far from the answer', () => {
    for (const task of tasks) if (isSet(task)) expect(Math.abs(behind(task.start, task.target))).toBeGreaterThanOrEqual(APART);
  });

  it('is right for a blind first try at most 1 time in 10', () => {
    for (const task of tasks) {
      expect(luck(task)).toBeLessThanOrEqual(0.1);
      expect(secondLuck(task)).toBeGreaterThanOrEqual(luck(task));
      expect(secondLuck(task)).toBeLessThanOrEqual(0.5);
    }
  });

  it('says the task in both languages, without figures for the voice', () => {
    for (const task of tasks) for (const language of ['nb', 'en'] as const) {
      expect(WORDS[language].questionSpoken(task)).not.toMatch(/\d|undefined/);
      expect(WORDS[language].solvedSpoken(task)).not.toMatch(/\d|undefined/);
      expect(WORDS[language].question(task)).not.toContain('undefined');
    }
  });

  it('helps without the answer, and shows it', () => {
    for (const task of tasks) for (const language of ['nb', 'en'] as const) {
      const { help, show } = picturesOf(task, language);
      const written = [help.line, help.says, ...(help.timeline?.times.map((time) => (time === null ? '' : inFigures(time))) ?? []), ...(help.timeline?.jumps.map((jump) => (jump === null ? '' : lengthShort(jump, language))) ?? [])];
      if (isSet(task)) {
        // Never both hands where they are to be.
        const both = help.face?.hour !== undefined && help.face.minute !== undefined;
        if (both) expect(onDial(help.face!.hour!) === task.target).toBe(false);
        if (task.kind === 'arrives') {
          expect(written).not.toContain(inFigures(task.from + task.lasts));
          expect(help.says).not.toContain(figuresSpoken(task.from + task.lasts, language));
        }
        if (task.kind === 'words' && !task.moved) expect(written.join(' ')).not.toContain(inWords(task.target, language));
        const last = show.moments.at(-1)!;
        if (task.kind !== 'arrives') expect([onDial(last.face!.hour!), last.face!.minute]).toEqual([task.target, task.target % 60]);
        else expect(last.line).toContain(inFigures(task.from + task.lasts));
      } else {
        expect(written).not.toContain(lengthShort(task.lasts, language));
        expect(help.says).not.toContain(lengthSpoken(task.lasts, language));
        expect(show.moments.at(-1)!.line).toContain(lengthShort(task.lasts, language));
      }
    }
  });
});

it('never asks the same thing twice in a row', () => {
  const all = SKILLS.flatMap(factsOf);
  for (let seed = 0; seed < SEEDS; seed += 1) {
    const rng = createRng(seed);
    let before: Task | undefined;
    for (let level = 0; level < 5; level += 1) {
      const practice = rng.pick(all);
      // Also when the same thing is chosen again and again.
      const chosen = rng.chance(0.3) && !/^(hours\/\d|halfHours)/.test(practice.fact) ? [practice, practice, practice, practice] : rng.shuffle(all).slice(0, 4);
      for (const task of tasksFor(() => chosen, rng, before)) {
        if (before) expect(keyOf(task)).not.toBe(keyOf(before));
        before = task;
      }
    }
  }
});

it('counts a length of time in parts that add up, at least two', () => {
  for (let from = 0; from < 1440; from += 5) for (let lasts = 15; lasts < 360; lasts += 5) {
    const parts = partsOf(from, lasts);
    expect(parts.length).toBeGreaterThan(1);
    expect(parts.length).toBeLessThanOrEqual(7);
    expect(parts.reduce((sum, part) => sum + part, 0)).toBe(lasts);
    expect(parts.every((part) => part > 0 && part < lasts)).toBe(true);
  }
});

it('counts the wheels and the starts as the chances say', () => {
  expect(LENGTHS).toBe(71);
  expect(startsFor(0, 30)).toHaveLength(19);
  expect(startsFor(0, 5)).toHaveLength(144 - 35);
});

/** Every five minutes, as people say them: the hour is `h`, and the next one `n`. */
const NB = ['h', 'fem over h', 'ti over h', 'kvart over h', 'ti på halv n', 'fem på halv n', 'halv n', 'fem over halv n', 'ti over halv n', 'kvart på n', 'ti på n', 'fem på n'];
const EN = ["h o'clock", 'five past h', 'ten past h', 'a quarter past h', 'twenty past h', 'twenty-five past h', 'half past h', 'twenty-five to n', 'twenty to n', 'a quarter to n', 'ten to n', 'five to n'];

it.each([['nb', NB], ['en', EN]] as const)('says all 144 five-minute times as people do (%s)', (language, patterns) => {
  let told = 0;
  for (let hour = 1; hour <= 12; hour += 1) for (const [i, pattern] of patterns.entries()) {
    const words = pattern.replace(/\bh\b/, String(hour)).replace(/\bn\b/, String((hour % 12) + 1));
    expect(inWords((hour % 12) * 60 + i * 5, language)).toBe(words);
    expect(inWords((hour % 12) * 60 + i * 5, language, true)).not.toMatch(/\d/);
    told += 1;
  }
  expect(told).toBe(144);
});

it('knows that halv fire is half past three', () => {
  expect(inWords(3 * 60 + 30, 'nb', true)).toBe('halv fire');
  expect(inWords(3 * 60 + 30, 'en', true)).toBe('half past three');
  expect(inWords(3 * 60 + 20, 'nb', true)).toBe('ti på halv fire');
});

it('writes and says times and lengths of time', () => {
  expect(inFigures(17 * 60 + 25)).toBe('17:25');
  expect(figuresSpoken(17 * 60 + 25, 'nb')).toBe('sytten tjuefem');
  expect(figuresSpoken(14 * 60 + 5, 'en')).toBe('fourteen oh five');
  expect(lengthShort(95, 'nb')).toBe('1 t 35 min');
  expect(lengthSpoken(95, 'en')).toBe('one hour and thirty-five minutes');
  expect(handsSaid(3 * 60 + 30, 'nb')).toBe('Den korte viseren står mellom 3 og 4. Den lange står på 6.');
  expect(handsSaid(5 * 60 + 23, 'en')).toBe('The short hand is between 5 and 6. The long hand is 3 marks after 4.');
});
