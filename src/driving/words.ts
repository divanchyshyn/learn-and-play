import type { Place } from './world';

const nb = {
  title: 'Ut på tur',
  /** What the picture shows. */
  scene: (vehicle: string): string => `${vehicle} på fjorden, sett bakfra.`,
  rudder: 'Ror',
  throttle: 'Gass',
  turns: { left: 'Mot venstre', none: 'Rett fram', right: 'Mot høyre' },
  gears: { back: 'Bakover', stop: 'Stopp', slow: 'Sakte', full: 'Full fart' },

  left: (litres: number, unit: string): string => `${litres} ${unit}`,
  /** The gauge is a button too. */
  gauge: (name: string, left: string): string => `${name}: ${left}. Fyll på.`,
  full: 'Tanken er full.',
  howMuch: 'Hvor mye vil du kjøpe?',
  priced: (amount: string, each: number): string => `${amount} à ${each} kr`,
  whole: (amount: string, price: number): string => `${amount} for ${price} kr`,
  perUnit: (price: number, unit: string): string => `${price} kr per ${unit}`,
  sold: (amount: string, name: string): string => `${amount} ${name.toLowerCase()}`,
  tooDear: 'Det har du ikke nok kroner til.',
  earnMore: (amount: string, price: number, lacks: number): string => `${amount} koster ${price} kr. Tjen ${lacks} kr til.`,
  earn: 'Tjen kroner',
  less: 'Mindre',
  more: 'Mer',
  buy: 'Kjøp',
  back: 'Tilbake',
  tow: 'Slep meg hjem',

  places: 'Funnet på turen',
  unknown: 'Ikke funnet ennå',
  names: { lighthouse: 'Fyret', seals: 'Selene', wreck: 'Vraket', barge: 'Lekteren' } satisfies Record<Place, string>,
  found: { lighthouse: 'Du fant fyret. Nå lyser det.', seals: 'Du fant selene.', wreck: 'Du fant vraket.', barge: 'Du fant lekteren. Den kan dyttes.' } satisfies Record<Place, string>,
};
const en: typeof nb = {
  title: 'Go for a trip',
  scene: (vehicle) => `${vehicle} on the fjord, seen from behind.`,
  rudder: 'Rudder',
  throttle: 'Throttle',
  turns: { left: 'To the left', none: 'Straight ahead', right: 'To the right' },
  gears: { back: 'Reverse', stop: 'Stop', slow: 'Slow', full: 'Full' },

  left: (litres, unit) => `${litres} ${unit}`,
  gauge: (name, left) => `${name}: ${left}. Fill up.`,
  full: 'The tank is full.',
  howMuch: 'How much do you want to buy?',
  priced: (amount, each) => `${amount} at ${each} kr each`,
  whole: (amount, price) => `${amount} for ${price} kr`,
  perUnit: (price, unit) => `${price} kr per ${unit}`,
  sold: (amount, name) => `${amount} of ${name.toLowerCase()}`,
  tooDear: 'You do not have enough kroner for that.',
  earnMore: (amount, price, lacks) => `${amount} cost ${price} kr. Earn ${lacks} kr more.`,
  earn: 'Earn kroner',
  less: 'Less',
  more: 'More',
  buy: 'Buy',
  back: 'Back',
  tow: 'Tow me home',

  places: 'Found on the trip',
  unknown: 'Not found yet',
  names: { lighthouse: 'The lighthouse', seals: 'The seals', wreck: 'The wreck', barge: 'The barge' },
  found: { lighthouse: 'You found the lighthouse. Now it shines.', seals: 'You found the seals.', wreck: 'You found the wreck.', barge: 'You found the barge. It can be pushed.' },
};
export const WORDS = { nb, en };
