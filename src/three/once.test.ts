import { expect, it } from 'vitest';
import { once } from './once';

it('makes it only the first time, also when there is nothing to give', () => {
  let times = 0;
  const thing = once(() => ({ nr: (times += 1) }));
  expect(times).toBe(0);
  expect(thing()).toBe(thing());
  expect(times).toBe(1);

  let asked = 0;
  const nothing = once(() => { asked += 1; });
  nothing();
  nothing();
  expect(asked).toBe(1);
});
