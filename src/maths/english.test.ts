import { expect, it } from 'vitest';
import { englishNumber } from '.';

it.each([
  [0, 'zero'], [13, 'thirteen'], [40, 'forty'], [48, 'forty-eight'], [100, 'one hundred'], [105, 'one hundred and five'],
  [342, 'three hundred and forty-two'], [1000, 'one thousand'], [1007, 'one thousand and seven'], [2150, 'two thousand one hundred and fifty'], [2.5, '2.5'],
])('says %d', (number, words) => {
  expect(englishNumber(number)).toBe(words);
});
