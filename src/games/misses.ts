/**
 * What the scene shows after a miss, in a few words. Every game uses these, so that the same thing is always said the same
 * way. They never say a number: neither the answer nor how far off it was.
 */
const nb = {
  short: 'For kort.',
  long: 'For langt.',
  little: 'For lite.',
  much: 'For mye.',
  few: 'For få.',
  many: 'For mange.',
  early: 'For tidlig.',
  late: 'For sent.',
  gap: 'Det er et hull igjen.',
  place: 'Det var ikke der.',
  different: 'Det er ikke likt.',
  fits: 'Det passer ikke ennå.',
};

const en: typeof nb = {
  short: 'Too short.',
  long: 'Too long.',
  little: 'Too little.',
  much: 'Too much.',
  few: 'Too few.',
  many: 'Too many.',
  early: 'Too early.',
  late: 'Too late.',
  gap: 'There is a gap left.',
  place: 'It was not there.',
  different: 'It is not the same.',
  fits: 'It does not fit yet.',
};

export const MISSES = { nb, en };
