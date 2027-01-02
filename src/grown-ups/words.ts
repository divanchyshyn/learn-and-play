import { listed } from '../language';

const nb = {
  title: 'For voksne',
  auto: 'Automatisk',
  on: 'På',
  off: 'Av',
  problems: {
    damaged: 'Fila er skadet og kan ikke brukes. Ingenting er endret.',
    'not-ours': 'Dette er ikke en fil fra Lek og lær. Ingenting er endret.',
    'too-new': 'Fila er fra en nyere utgave. Last siden på nytt, og prøv igjen. Ingenting er endret.',
  },

  practised: 'Hva som øves',
  practisedText: 'På «Automatisk» åpner et tema når det som kommer før, sitter. Velg «På» for å åpne det nå, eller «Av» for å la det være. Spillene blander det som er vanskelig, nytt og lett.',
  /** Only when there are games for more than one of them. */
  together: 'Tall, rom og mønstre følges ad: Det som er kommet langt foran resten, hviler til resten har kommet etter.',
  allOff: 'Alt er av. Da gir hvert spill de letteste oppgavene det har.',
  seeWhat: 'Se hva som sitter',
  difficult: (examples: readonly string[]): string => `Vanskelig nå, for eksempel: ${examples.join(', ')}`,

  skill: {
    sticks: 'Sitter',
    some: (known: number, needed: number): string => `${known} av ${needed} sitter`,
    open: 'Ikke begynt',
    waits: (names: readonly string[]): string => `Åpner når dette sitter: ${listed('nb', names)}`,
    closed: 'Ikke åpen',
    early: 'Hviler til resten har kommet etter',
    tired: 'Hviler litt, og det som kommer før, øves mer',
  },
  topic: {
    off: 'Øves ikke',
    sticks: 'Alt sitter',
    later: 'Åpner senere',
  },

  shift: 'Skift',
  shiftText: 'Et skift er noen korte jobber med to åpne steder å velge mellom. Etterpå er alt åpent. Uten skift er alt åpent hele tida. Et skift som er begynt, blir som det var.',
  jobs: 'Jobber i et skift',
  noShift: 'Uten skift',
  jobsMany: (count: number): string => `${count} jobber`,
  tasks: 'Oppgaver i en jobb',

  saving: 'Lagring',
  savingText: 'Alt lagres av seg selv, men bare i denne nettleseren. Sletter du nettleserdata, blir det borte. Lagre til en fil for å ta vare på det, eller for å flytte det til en annen enhet.',
  /** What there is in a save, in one line. */
  save: (kroner: number, solved: number, finished: readonly string[]): string =>
    `${kroner} kr, ${solved} løste oppgaver${finished.length > 0 ? ` og ferdig ${listed('nb', finished.map((name) => name.toLowerCase()))}` : ''}`,
  now: (save: string): string => `Her og nå: ${save}.`,
  file: 'lek-og-laer',
  made: 'Fila er laget. Se blant nedlastede filer.',
  toFile: 'Lagre til fil',
  fromFile: 'Hent fra fil',
  fileToFetch: 'Fil å hente',
  ask: 'Hente fra fila?',
  inFile: (save: string): string => `I fila: ${save}.`,
  replaces: (save: string): string => `Den tar plassen til det som er her nå: ${save}.`,
  fetched: 'Alt er hentet fra fila.',
  fetch: 'Hent fra fila',
  cancel: 'Avbryt',

  home: 'På hjemskjermen og uten nett',
  homeText: [
    'Når siden har vært åpnet én gang, virker den også uten nett. Nye utgaver kommer av seg selv, og alt som er gjort, blir værende.',
    'iPhone og iPad: Trykk på Del i Safari, og velg «Legg til på Hjem-skjerm».',
    'Android: Åpne menyen i Chrome, og velg «Legg til på startsiden» eller «Installer app».',
    'På iPhone og iPad begynner appen på hjemskjermen på nytt. Lagre til fil i Safari først, og hent fila i appen.',
  ],
};

const en: typeof nb = {
  title: 'For grown-ups',
  auto: 'Automatic',
  on: 'On',
  off: 'Off',
  problems: {
    damaged: 'The file is damaged and cannot be used. Nothing has changed.',
    'not-ours': 'This is not a file from Learn and Play. Nothing has changed.',
    'too-new': 'The file is from a newer version. Reload the page and try again. Nothing has changed.',
  },

  practised: 'What is practised',
  practisedText: 'With “Automatic”, a topic opens when what comes before it has been learned. Choose “On” to open it now, or “Off” to leave it out. The games mix what is difficult, new and easy.',
  together: 'Numbers, space and patterns keep together: what is far ahead of the rest pauses until the rest has caught up.',
  allOff: 'Everything is off. Each game then gives the easiest tasks it has.',
  seeWhat: 'See what has been learned',
  difficult: (examples) => `Difficult now, for example: ${examples.join(', ')}`,

  skill: {
    sticks: 'Learned',
    some: (known, needed) => `${known} of ${needed} learned`,
    open: 'Not started',
    waits: (names) => `Opens when this is learned: ${listed('en', names)}`,
    closed: 'Not open',
    early: 'Pauses until the rest has caught up',
    tired: 'Pauses for a while, and what comes before it is practised more',
  },
  topic: {
    off: 'Not practised',
    sticks: 'All learned',
    later: 'Opens later',
  },

  shift: 'Shift',
  shiftText: 'A shift is a few short jobs, with two open places to choose between. Afterwards everything is open. Without shifts everything is open all the time. A shift that has begun stays as it was.',
  jobs: 'Jobs in a shift',
  noShift: 'No shifts',
  jobsMany: (count) => `${count} jobs`,
  tasks: 'Tasks in a job',

  saving: 'Saving',
  savingText: 'Everything is saved by itself, but only in this browser. If you delete browser data, it is gone. Save to a file to keep it safe, or to move it to another device.',
  save: (kroner, solved, finished) =>
    `${kroner} kr, ${solved} tasks solved${finished.length > 0 ? `. Finished: ${listed('en', finished.map((name) => name.toLowerCase()))}` : ''}`,
  now: (save) => `Here and now: ${save}.`,
  file: 'learn-and-play',
  made: 'The file is made. Look among your downloads.',
  toFile: 'Save to file',
  fromFile: 'Load from file',
  fileToFetch: 'File to load',
  ask: 'Load from the file?',
  inFile: (save) => `In the file: ${save}.`,
  replaces: (save) => `It replaces what is here now: ${save}.`,
  fetched: 'Everything is loaded from the file.',
  fetch: 'Load the file',
  cancel: 'Cancel',

  home: 'On the home screen, and offline',
  homeText: [
    'Once the page has been opened, it also works offline. New versions come by themselves, and everything that has been done is kept.',
    'iPhone and iPad: Tap Share in Safari, and choose “Add to Home Screen”.',
    'Android: Open the menu in Chrome, and choose “Add to Home screen” or “Install app”.',
    'On iPhone and iPad, the app on the home screen starts from the beginning. Save to a file in Safari first, and load the file in the app.',
  ],
};

export const WORDS = { nb, en };
export type GrownUpWords = typeof nb;
