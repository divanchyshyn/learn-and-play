import { expect, it } from 'vitest';
import { INSTALLED } from '../games/installed';
import { LANGUAGES } from '../language';
import { emptyMemory, hasEquations, HOWS, remember, resting, SKILL_IDS, SKILLS } from '../maths';
import type { Course, MathsMemory, Solved } from '../maths';
import { newShifts } from '../shift/rules';
import { CLICKER, STRUGGLER, THINKER } from '../test/players';
import { datesUpTo, daysView, endedAs, explained, lastShift, RUSHING, strandsPractised, strandsView, talksOf, totalOf, written } from './overview';
import { HINTS } from './overviewWords';
import { playWeeks } from './weeks';

const LAST = new Date(2027, 2, 10);
const TODAY = '2027-03-10';
const COURSE: Course = { installed: INSTALLED };
const weeks = (player = THINKER, tasks = 12) => playWeeks(player, { days: 21, tasks, last: LAST, seed: 'overview' });

it('lists the days up to today over the end of a month, and over the change to summer time', () => {
  expect(datesUpTo('2027-03-02', 4)).toEqual(['2027-02-27', '2027-02-28', '2027-03-01', '2027-03-02']);
  expect(datesUpTo('2027-03-29', 3)).toEqual(['2027-03-27', '2027-03-28', '2027-03-29']);
});

it('says only what happened, day by day and by strand', () => {
  const { progress, happened } = weeks(STRUGGLER);
  const { days } = progress.store.getState();
  const drawn = daysView(days, TODAY);
  expect(drawn).toHaveLength(14);
  for (const { date, counts } of drawn) {
    expect(counts).toEqual(HOWS.map((how) => happened.filter((one) => one.date === date && one.how === how).length));
  }
  const sum = (all: readonly { counts: readonly number[] }[]) => all.reduce((total, { counts }) => total + totalOf(counts), 0);
  expect(sum(strandsPractised(days, TODAY))).toBe(sum(drawn));
});

it('names every skill that is practised here once, and only once', () => {
  for (const player of [THINKER, STRUGGLER, CLICKER]) {
    const { progress } = weeks(player, 30);
    const views = strandsView(progress.store.getState().memory, progress.course(), 'nb');
    const named = views.flatMap(({ good, needs, next, rests }) => [...good, ...needs, ...next, ...rests.flatMap(({ skills }) => skills)].map(({ id }) => id));
    expect([...named].sort()).toEqual(SKILL_IDS.filter((id) => INSTALLED.has(id)).sort());
  }
});

it('says that the same rests as the choice of tasks does', () => {
  // Everything with numbers is open and sticks, and nothing else has been tried.
  const memory: MathsMemory = {
    ...emptyMemory(), opened: SKILL_IDS,
    facts: Object.fromEntries(SKILLS.filter(({ strand }) => strand === 'number').flatMap(({ facts }) => [...facts.keys()].map((fact) => [fact, { strength: 5, last: 1 }]))),
  };
  const views = strandsView(memory, COURSE, 'nb');
  const rests = views.flatMap((view) => view.rests);
  const early = rests.filter(({ why }) => why === 'early').flatMap(({ skills }) => skills.map(({ id }) => id));
  expect(early.sort()).toEqual([...resting(memory, COURSE)].filter(([, why]) => why === 'early').map(([id]) => id).sort());
  expect(early.length).toBeGreaterThan(0);
  expect(rests.every(({ behind }) => behind.length > 0)).toBe(true);
  const numbers = views.find(({ strand }) => strand === 'number')!.rests;
  expect(numbers.length).toBeGreaterThan(0);
  expect(numbers.every(({ known }) => known)).toBe(true);
  // Turned on, it rests no longer.
  const switches = Object.fromEntries(early.map((id) => [id, true]));
  expect(strandsView(memory, { installed: INSTALLED, switches }, 'nb').flatMap((view) => view.rests)).toEqual([]);
});

it('counts clicks as the memory does', () => {
  const clicked: Solved = { problem: { skill: 'plus20', fact: '2+3' }, how: 'clicked' };
  const alone: Solved = { ...clicked, how: 'alone' };
  let memory = emptyMemory();
  for (let i = 0; i <= RUSHING + 1; i += 1) memory = remember(memory, [clicked], COURSE);
  expect(memory.rushed).toBeGreaterThan(RUSHING);
  expect(remember(memory, [alone], COURSE).facts).toEqual({});
});

it('says nothing when there is too little to go on', () => {
  const { progress } = playWeeks(THINKER, { days: 1, tasks: 6, last: LAST, seed: 'little' });
  expect(talksOf(progress.store.getState().memory, progress.store.getState().days, progress.course(), TODAY, 'nb')).toEqual([]);
  expect(talksOf(emptyMemory(), {}, COURSE, TODAY, 'nb')).toEqual([]);
});

it.each(LANGUAGES)('finds two or three things to talk about, and says first that much was clicked, in %s', (language) => {
  const talks = (player: typeof THINKER) => {
    const { progress, happened } = weeks(player);
    const { memory, days } = progress.store.getState();
    const week = new Set(datesUpTo(TODAY, 7));
    return { found: talksOf(memory, days, progress.course(), TODAY, language), week: happened.filter(({ date }) => week.has(date)) };
  };
  const clicker = talks(CLICKER);
  expect(clicker.found[0]).toMatchObject({ kind: 'clicked', count: clicker.week.filter(({ how }) => how === 'clicked').length, total: clicker.week.length });
  for (const player of [THINKER, STRUGGLER, CLICKER]) {
    const { found } = talks(player);
    expect(found.length).toBeGreaterThan(0);
    expect(found.length).toBeLessThanOrEqual(3);
    for (const talk of found) if (talk.example) expect(talk.example.how).not.toBe('');
  }
  expect(talks(THINKER).found.map(({ kind }) => kind)).not.toContain('clicked');
});

it('has an example and an explanation for every fact, in both languages, without the answer', () => {
  for (const { id, facts } of SKILLS) {
    for (const language of LANGUAGES) {
      if (!hasEquations(id)) expect(HINTS[language][id as keyof typeof HINTS.nb], id).toBeTruthy();
      for (const fact of facts.keys()) {
        expect(explained(id, fact, language)).toBeTruthy();
        if (hasEquations(id)) expect(written(id, fact)).toMatch(/\?|^\d+( [+−×:≈] \d+)?( kr)?$/);
      }
    }
  }
  expect(explained('plus20', '5+8', 'nb')).toMatch(/8 \+ 2 = 10, og så 3 til/);
  expect(explained('minus20', '13-5', 'en')).toMatch(/13 − 3 = 10, and then 2 more/);
});

it('tells where the player was in the shift now, or in the one before', () => {
  const shifts = newShifts();
  expect(lastShift(shifts)).toBeNull();
  const before = { ...shifts, before: [['bridge'], ['vault']] };
  expect(lastShift(before)).toEqual({ date: null, done: 2, jobs: 2, games: ['bridge', 'vault'] });
  const now = { date: TODAY, nr: 1, weather: 'fog' as const, jobs: 3, tasks: 4, out: [], over: [{ games: ['rover'], tasks: 4 }], job: null };
  expect(lastShift({ ...before, now })).toEqual({ date: TODAY, done: 1, jobs: 3, games: ['rover'] });
  expect(lastShift({ ...before, jobs: 0, now })).toBeNull();
});

it('counts how the tasks of a day ended', () => {
  expect(endedAs([1, 2, 3, 4], 'shown')).toBe(3);
});
