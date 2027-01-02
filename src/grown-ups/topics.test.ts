import { expect, it } from 'vitest';
import { INSTALLED } from '../games/installed';
import { chooseProblems, createRng, emptyMemory, hasEquations, remember, SKILL_IDS, SKILLS, skillOf, TOPICS } from '../maths';
import type { Course, MathsMemory, SkillId, SkillSwitches } from '../maths';
import { topicsOf } from './topics';
import { WORDS } from './words';

const COURSE: Course = { installed: INSTALLED };
const ALL: Course = { installed: new Set(SKILL_IDS) };
/** What `chooseProblems` can practise. The others come with games that make their own tasks. */
const SUMS: Course = { installed: new Set([...INSTALLED].filter(hasEquations)) };
const topic = (id: string, memory: MathsMemory, switches: SkillSwitches) => topicsOf(memory, { installed: INSTALLED, switches }, 'nb').find((view) => view.id === id)!;

it('shows a new player what is open and what opens later', () => {
  const memory = emptyMemory();
  expect(topicsOf(memory, COURSE, 'nb').flatMap(({ skills }) => skills).length).toBe(INSTALLED.size);
  expect(topic('to20', memory, {})).toMatchObject({ choice: 'auto', status: '0 av 4 sitter', share: 0 });
  expect(topic('to20', memory, {}).skills[0]).toMatchObject({ open: true, status: 'Ikke begynt', difficult: [] });
  expect(topic('tables', memory, {}).status).toBe('Åpner senere');
  expect(topic('doubling', memory, {}).skills[0]!.status).toBe('Åpner når dette sitter: Pluss til 20');
});

it('tells the choice of an adult apart from the learning order', () => {
  const tables = SKILLS.filter((skill) => skill.topic === 'tables').map(({ id }) => id);
  const all = (on: boolean) => Object.fromEntries(tables.map((id) => [id, on]));
  expect(topic('tables', emptyMemory(), all(true))).toMatchObject({ choice: 'on', status: '0 av 9 sitter' });
  expect(topic('tables', emptyMemory(), all(false))).toMatchObject({ choice: 'off', status: 'Øves ikke' });
  expect(topic('tables', emptyMemory(), { table2: true }).choice).toBe('mixed');
});

it('shows what is difficult without the answer, and everything that sticks in the end', () => {
  let memory: MathsMemory = emptyMemory();
  for (let i = 0; i < 6000; i += 1) {
    const [problem] = chooseProblems({ memory, course: SUMS, skills: SKILL_IDS, count: 1, rng: createRng(i) });
    memory = remember(memory, [{ problem: problem!, how: i > 400 || i % 3 > 0 ? 'alone' : 'shown' }], SUMS);
    if (i % 100 === 0) {
      for (const { skills } of topicsOf(memory, SUMS, 'nb')) for (const { difficult, share } of skills) {
        expect(share).toBeLessThanOrEqual(1);
        for (const text of difficult) expect(text).toMatch(/^\d+( [+−×:] \d+)?$/);
      }
    }
  }
  expect(new Set(topicsOf(memory, SUMS, 'nb').map(({ status }) => status))).toEqual(new Set(['Alt sitter']));
});

it('shows a topic only when a game practises it, and says nothing of what is missing', () => {
  const ids = (course: Course) => topicsOf(emptyMemory(), course, 'nb').map(({ id }) => id);
  expect(ids(ALL)).toEqual(Object.keys(TOPICS));
  const installed = new Set<SkillId>(['plus20', 'doubles', 'skip2', 'table2']);
  expect(ids({ installed })).toEqual(['to20', 'doubling', 'tables', 'patterns']);
  // Counting in twos comes before the table, but only where it can be practised.
  const waits = (course: Course) => topicsOf(emptyMemory(), course, 'nb').flatMap(({ skills }) => skills).find(({ id }) => id === 'table2')!.status;
  expect(waits(ALL)).toContain(skillOf('skip2').name.nb);
  expect(waits(SUMS)).not.toContain(skillOf('skip2').name.nb);
});

it.each(['nb', 'en'] as const)('says why an open skill rests, in %s', (language) => {
  const memory: MathsMemory = {
    ...emptyMemory(), tasks: 20, opened: ['bonds20', 'plus20', 'minus20', 'table3'],
    facts: { '2+3': { strength: 1, last: 1 } }, recent: { plus20: { answers: '', until: 40 } },
  };
  const statusOf = (course: Course, id: SkillId) => topicsOf(memory, course, language).flatMap(({ skills }) => skills).find((skill) => skill.id === id)!.status;
  const { early, tired } = WORDS[language].skill;
  expect(statusOf(ALL, 'table3')).toBe(early);
  expect(statusOf(ALL, 'plus20')).toBe(tired);
  // An adult decides over it.
  expect(statusOf({ ...ALL, switches: { table3: true } }, 'table3')).not.toBe(early);
});
