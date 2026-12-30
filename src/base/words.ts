const nb = {
  base: 'Basen',
  grownUps: 'For voksne',
  trip: 'Ut på tur',
  /** What the picture shows: the vehicle on the slip, and what is said of those that are launched. */
  scene: (building: string | null, launched: readonly string[]): string => ['Havna.', ...(building ? [`${building} bygges på slippen.`] : []), ...launched].join(' '),
};

const en: typeof nb = {
  base: 'The base',
  grownUps: 'For grown-ups',
  trip: 'Go for a trip',
  scene: (building, launched) => ['The harbour.', ...(building ? [`${building} is being built on the slipway.`] : []), ...launched].join(' '),
};

export const WORDS = { nb, en };
