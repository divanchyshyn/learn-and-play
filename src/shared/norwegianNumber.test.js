import { describe, it, expect } from 'vitest';
import { norwegianNumber } from './norwegianNumber.js';

describe('norwegianNumber', () => {
  it.each([
    [0, 'null'],
    [7, 'sju'],
    [14, 'fjorten'],
    [20, 'tjue'],
    [21, 'tjueen'],
    [40, 'førti'],
    [52, 'femtito'],
    [68, 'sekstiåtte'],
    [100, 'hundre'],
  ])('says %i as "%s"', (value, word) => {
    expect(norwegianNumber(value)).toBe(word);
  });

  it('gives digits back outside 0 to 100', () => {
    expect(norwegianNumber(101)).toBe('101');
    expect(norwegianNumber(-1)).toBe('-1');
  });
});
