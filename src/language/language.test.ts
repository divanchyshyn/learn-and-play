import { expect, it } from 'vitest';
import { deviceLanguage, listed } from '.';

it.each([['nb-NO', 'nb'], ['nn', 'nb'], ['no', 'nb'], ['NB_no', 'nb'], ['en-US', 'en'], ['de-DE', 'en'], ['nl-NL', 'en'], [undefined, 'en']])('starts a device in %s with %s', (tag, language) => {
  expect(deviceLanguage(tag)).toBe(language);
});

it('lists names', () => {
  expect(listed('nb', ['A', 'B', 'C'])).toBe('A, B og C');
  expect(listed('en', ['A', 'B', 'C'])).toBe('A, B and C');
});
