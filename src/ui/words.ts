const nb = {
  keypad: 'Talltastatur',
  answer: 'Svar',
  erase: 'Slett',
  done: 'Klar',
  line: 'Tallinje',
  notChosen: 'Ikke valgt',
  inFirstHalf: (min: number) => `Mellom ${min} og midten`,
  inMiddle: 'På midten',
  inLastHalf: (max: number) => `Mellom midten og ${max}`,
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
  inFirstHalf: (min: number) => `Between ${min} and the middle`,
  inMiddle: 'In the middle',
  inLastHalf: (max: number) => `Between the middle and ${max}`,
  close: 'Close',
  read: 'Read aloud',
  soundOff: 'Turn sound off',
  soundOn: 'Turn sound on',
};

export const WORDS = { nb, en };
