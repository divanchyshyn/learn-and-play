import { expect, it } from 'vitest';
import { chooseProblems, createRng, emptyMemory, remember, SKILL_IDS, SKILLS } from '../maths';
import type { MathsMemory, SkillSwitches } from '../maths';
import { topicsOf } from './topics';

const topic = (id: string, memory: MathsMemory, switches: SkillSwitches) => topicsOf(memory, switches, 'nb').find((view) => view.id === id)!;

it('shows a new player what is open and what opens later', () => {
  const memory = emptyMemory();
  expect(topicsOf(memory, {}, 'nb').flatMap(({ skills }) => skills).length).toBe(SKILLS.length);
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
    const [problem] = chooseProblems({ memory, skills: SKILL_IDS, count: 1, rng: createRng(i) });
    memory = remember(memory, { problem: problem!, firstTry: i > 400 || i % 3 > 0 });
    if (i % 100 === 0) {
      for (const { skills } of topicsOf(memory, {}, 'nb')) for (const { difficult, share } of skills) {
        expect(share).toBeLessThanOrEqual(1);
        for (const text of difficult) expect(text).toMatch(/^\d+( [+−×:] \d+)?$/);
      }
    }
  }
  expect(topicsOf(memory, {}, 'nb').map(({ status }) => status)).toEqual(Array(8).fill('Alt sitter'));
});
