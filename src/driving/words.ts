const nb = {
  title: 'Ut på tur',
  /** What the picture shows. */
  scene: (vehicle: string): string => `${vehicle} på fjorden, sett bakfra.`,
  rudder: 'Ror',
  throttle: 'Gass',
  turns: { left: 'Mot venstre', none: 'Rett fram', right: 'Mot høyre' },
  gears: { back: 'Bakover', stop: 'Stopp', slow: 'Sakte', full: 'Full fart' },
  goHome: 'Seil hjem',
};
const en: typeof nb = {
  title: 'Go for a trip',
  scene: (vehicle) => `${vehicle} on the fjord, seen from behind.`,
  rudder: 'Rudder',
  throttle: 'Throttle',
  turns: { left: 'To the left', none: 'Straight ahead', right: 'To the right' },
  gears: { back: 'Backwards', stop: 'Stop', slow: 'Slow', full: 'Full speed' },
  goHome: 'Sail home',
};
export const WORDS = { nb, en };
