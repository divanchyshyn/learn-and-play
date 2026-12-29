const nb = {
  keypad: 'Talltastatur',
  answer: 'Svar',
  erase: 'Slett',
  done: 'Klar',
  line: 'Tallinje',
  notChosen: 'Ikke valgt',
  /** Hundreds, tens and ones. */
  places: ['hundrere', 'tiere', 'enere'],
  rows: (rows: number, columns: number): string => `${rows} rader med ${columns} i hver`,
  close: 'Lukk',
  read: 'Les høyt',
  soundOff: 'Slå av lyd',
  soundOn: 'Slå på lyd',
};

const en: typeof nb = {
  keypad: 'Number pad',
  answer: 'Answer',
  erase: 'Delete',
  done: 'Done',
  line: 'Number line',
  notChosen: 'Not chosen',
  places: ['hundreds', 'tens', 'ones'],
  rows: (rows, columns) => `${rows} rows with ${columns} in each`,
  close: 'Close',
  read: 'Read aloud',
  soundOff: 'Turn sound off',
  soundOn: 'Turn sound on',
};

export const WORDS = { nb, en };
