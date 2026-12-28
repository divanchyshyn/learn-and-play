import { expect, it } from 'vitest';
import { norwegianNumber } from '.';

it.each([
  [0, 'null'], [7, 'sju'], [20, 'tjue'], [48, 'førtiåtte'], [100, 'hundre'], [107, 'hundre og sju'], [240, 'to hundre og førti'],
  [999, 'ni hundre og nittini'], [1000, 'tusen'], [1150, 'ett tusen ett hundre og femti'], [2005, 'to tusen og fem'],
  [12000, '12000'], [-3, '-3'], [2.5, '2.5'],
])('says %d', (number, words) => {
  expect(norwegianNumber(number)).toBe(words);
});
