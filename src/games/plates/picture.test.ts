import { expect, it } from 'vitest';
import { createRng, SKILLS } from '../../maths';
import type { Practice } from '../../maths';
import { nearestFilling } from './filling';
import { sizeOf } from './flat';
import { helpedPuts, pictureOf } from './picture';
import type { Now, Picture } from './picture';
import { isRight, NOTHING, SKILLS as OWN, tasksFor } from './rules';
import type { Made, Task } from './rules';
import { WORDS } from './words';

const practice: Practice[] = SKILLS.filter(({ id }) => OWN.includes(id)).flatMap(({ id, facts }) => [...facts.keys()].map((fact) => ({ skill: id, fact })));
/** Many tasks of every sort there is. */
const tasks: Task[] = [1, 6, 12].flatMap((level) => Array.from({ length: 8 }, (_, seed) => tasksFor(() => practice, level, createRng(`${level} ${seed}`))).flat());

/** Something that is wrong. */
function wrong(task: Task): Made {
  switch (task.kind) {
    case 'sort': return { ...NOTHING, chosen: [task.plates.findIndex(({ fits }) => !fits)] };
    case 'compose': return NOTHING;
    case 'mirror': return { ...NOTHING, built: task.wanted.cells.map(() => 0) };
    case 'parts': return { ...NOTHING, chosen: task.plates.map((_, i) => i * 8).slice(1) };
    case 'squares': return { ...NOTHING, number: 99 };
    case 'make': return { ...NOTHING, plate: task.count === 1 ? [2, 1] : [1, 1] };
  }
}
const now = (task: Task, more: Partial<Now> = {}): Now => ({ task, made: NOTHING, given: null, moment: 'asking', changed: false, step: 0, held: null, ...more });
const numbers = ({ chalk }: Picture): string[] => chalk.flatMap((mark) => (mark.kind === 'text' ? [mark.text] : []));

it('helps without the answer, in the scene and in words', () => {
  for (const task of tasks) {
    const made = wrong(task);
    expect(isRight(task, made)).toBe(false);
    const picture = pictureOf(now(task, { made, given: made, moment: 'helping' }), 1, WORDS.nb);
    if (task.kind === 'squares') expect(numbers(picture)).not.toContain(String(sizeOf(task.hole)));
    if (task.kind === 'make') expect(numbers(picture)).not.toContain(String(task.count));
    // One plate that is right, and at least one that is left to find.
    if (task.kind === 'compose') expect(helpedPuts(task, []).length).toBeLessThan(nearestFilling(task.hole, task.plates, []).length);
    for (const words of [WORDS.nb, WORDS.en]) expect(words.help(task)).not.toMatch(/\d/);
  }
});

it('keeps everything that can be pressed inside the picture, on a screen of any shape', () => {
  for (const task of tasks) for (const aspect of [0.7, 1, 1.6]) {
    const { frame: [left, low, right, high], keys } = pictureOf(now(task), aspect, WORDS.nb);
    expect(new Set(keys.map(({ name }) => name)).size).toBe(keys.length);
    expect(new Set(keys.map(({ label }) => label)).size, task.kind).toBe(keys.length);
    for (const { points } of keys) for (const [x, y] of points) {
      expect(x).toBeGreaterThanOrEqual(left);
      expect(x).toBeLessThanOrEqual(right);
      expect(y).toBeGreaterThanOrEqual(low);
      expect(y).toBeLessThanOrEqual(high);
    }
  }
});
