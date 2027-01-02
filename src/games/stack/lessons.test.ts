import { expect, it } from 'vitest';
import { createRng, skillOf } from '../../maths';
import type { Practice } from '../../maths';
import { picturesOf } from './lessons';
import { answerOf, countOf, keyOf, SKILLS, tasksFor } from './rules';
import type { Task } from './rules';
import { WORDS } from './words';

const facts = SKILLS.flatMap((skill) => [...skillOf(skill).facts.keys()].map((fact): Practice => ({ skill, fact })));
const tasks = [...new Map(facts.flatMap((fact) => Array.from({ length: 150 }, (_, seed): [string, Task] => {
  const [task] = tasksFor(() => [fact], 1 + (seed % 12), createRng(seed));
  return [keyOf(task!), task!];
})).values()).values()];
const numbers = (words: string): number[] => (words.match(/\d+/g) ?? []).map(Number);

it.each(['nb', 'en'] as const)('never holds the answer in the help, and ends with it when it is shown (%s)', (language) => {
  for (const task of tasks) {
    const { help, show } = picturesOf(task, WORDS[language]);
    if (task.kind === 'cubes' || task.kind === 'volume') {
      const answer = answerOf(task);
      for (const words of [help.line, help.says, ...help.plans.map(({ name }) => name ?? '')]) expect(numbers(words)).not.toContain(answer);
      expect(help.plans.every((plan) => !plan.numbers && !plan.along)).toBe(true);
      expect(numbers(show.moments.at(-1)!.line).at(-1)).toBe(answer);
      expect(numbers(show.says).at(-1)).toBe(answer);
    } else {
      // The heights in the squares are the answer.
      expect(help.plans.every((plan) => !plan.numbers)).toBe(true);
    }
    // When nothing is on top, the lowest layer would be all of it.
    if (task.kind === 'build') expect(help.plans[0]!.full.filter(Boolean).length).toBeLessThan(countOf(task.stack));
    expect(WORDS[language].question(task)).not.toMatch(/\d/);
  }
});
