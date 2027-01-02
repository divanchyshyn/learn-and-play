import { englishNumber, norwegianNumber } from '../../maths';
import { figuresSpoken, handsSaid, inFigures, inWords, lengthShort, lengthSpoken } from './time';
import type { Task } from './rules';

const MOVED = {
  nb: { '-1': 'en time før', '1': 'en time etter', '2': 'to timer etter' },
  en: { '-1': 'one hour before', '1': 'one hour after', '2': 'two hours after' },
} as const;

const nb = {
  /** The question as it is written. Almost nothing: the rest is on the board. */
  question: (task: Task): string => {
    switch (task.kind) {
      case 'words': return task.moved ? `Still klokka ${MOVED.nb[task.moved.by]} ${task.moved.from}.` : `Still klokka på ${inWords(task.target, 'nb')}.`;
      case 'digital': return `Still klokka på ${inFigures(task.at)}.`;
      case 'arrives': return 'Når er ferga framme? Still klokka.';
      case 'until': return 'Hvor lenge er det til ferga går?';
    }
  },
  /** And as it is read aloud. */
  questionSpoken: (task: Task): string => {
    switch (task.kind) {
      case 'words': return task.moved ? `Still klokka ${MOVED.nb[task.moved.by]} ${norwegianNumber(task.moved.from)}.` : `Still klokka på ${inWords(task.target, 'nb', true)}.`;
      case 'digital': return `Still klokka på ${figuresSpoken(task.at, 'nb')}.`;
      case 'arrives': return `Ferga går ${figuresSpoken(task.from, 'nb')}. Overfarten tar ${lengthSpoken(task.lasts, 'nb')}. Når er den framme? Still klokka.`;
      case 'until': return `Klokka er ${figuresSpoken(task.from, 'nb')}. Ferga går ${figuresSpoken(task.to, 'nb')}. Hvor lenge er det til?`;
    }
  },
  solved: (task: Task): string => {
    switch (task.kind) {
      case 'arrives': return `Riktig, ${inFigures(task.from + task.lasts)}. Bommen går opp, og ferga går.`;
      case 'until': return `Riktig, ${lengthShort(task.lasts, 'nb')}. Bommen går opp, og ferga går.`;
      default: return 'Riktig. Bommen går opp, og ferga går.';
    }
  },
  solvedSpoken: (task: Task): string => {
    switch (task.kind) {
      case 'arrives': return `Riktig, ${figuresSpoken(task.from + task.lasts, 'nb')}. Bommen går opp, og ferga går.`;
      case 'until': return `Riktig, ${lengthSpoken(task.lasts, 'nb')}. Bommen går opp, og ferga går.`;
      default: return 'Riktig. Bommen går opp, og ferga går.';
    }
  },
  /** The controls. */
  hourBack: '− 1 time',
  hourOn: '+ 1 time',
  back: (step: number): string => `− ${step} min`,
  on: (step: number): string => `+ ${step} min`,
  ready: 'Klar',
  hands: 'Still viserne',
  wheels: 'Hvor lenge',
  hours: 'Timer',
  minutes: 'Minutter',
  short: 'T',
  min: 'Min',
  more: 'Opp',
  less: 'Ned',
  /** The board on the quay. */
  departure: 'Avgang',
  now: 'Nå',
  crossing: 'Overfart',
  arrival: 'Framme',
  board: 'Tavla på kaia',
  level: (level: number, at: number, of: number): string => `Nivå ${level}, oppgave ${at} av ${of}`,
  scene: (time: number): string => `Fergekaia med den store klokka, ferga og bilene. ${handsSaid(time, 'nb')}`,
  clockFace: (time: number): string => `Klokka. ${handsSaid(time, 'nb')}`,
  said: (time: number): string => handsSaid(time, 'nb'),
};

const en: typeof nb = {
  question: (task) => {
    switch (task.kind) {
      case 'words': return task.moved ? `Set the clock to ${MOVED.en[task.moved.by]} ${task.moved.from} o'clock.` : `Set the clock to ${inWords(task.target, 'en')}.`;
      case 'digital': return `Set the clock to ${inFigures(task.at)}.`;
      case 'arrives': return 'When is the ferry there? Set the clock.';
      case 'until': return 'How long until the ferry leaves?';
    }
  },
  questionSpoken: (task) => {
    switch (task.kind) {
      case 'words': return task.moved ? `Set the clock to ${MOVED.en[task.moved.by]} ${englishNumber(task.moved.from)} o'clock.` : `Set the clock to ${inWords(task.target, 'en', true)}.`;
      case 'digital': return `Set the clock to ${figuresSpoken(task.at, 'en')}.`;
      case 'arrives': return `The ferry leaves at ${figuresSpoken(task.from, 'en')}. The crossing takes ${lengthSpoken(task.lasts, 'en')}. When is it there? Set the clock.`;
      case 'until': return `It is ${figuresSpoken(task.from, 'en')}. The ferry leaves at ${figuresSpoken(task.to, 'en')}. How long is it until then?`;
    }
  },
  solved: (task) => {
    switch (task.kind) {
      case 'arrives': return `Right, ${inFigures(task.from + task.lasts)}. The barrier opens, and the ferry leaves.`;
      case 'until': return `Right, ${lengthShort(task.lasts, 'en')}. The barrier opens, and the ferry leaves.`;
      default: return 'Right. The barrier opens, and the ferry leaves.';
    }
  },
  solvedSpoken: (task) => {
    switch (task.kind) {
      case 'arrives': return `Right, ${figuresSpoken(task.from + task.lasts, 'en')}. The barrier opens, and the ferry leaves.`;
      case 'until': return `Right, ${lengthSpoken(task.lasts, 'en')}. The barrier opens, and the ferry leaves.`;
      default: return 'Right. The barrier opens, and the ferry leaves.';
    }
  },
  hourBack: '− 1 hour',
  hourOn: '+ 1 hour',
  back: (step) => `− ${step} min`,
  on: (step) => `+ ${step} min`,
  ready: 'Done',
  hands: 'Turn the hands',
  wheels: 'How long',
  hours: 'Hours',
  minutes: 'Minutes',
  short: 'H',
  min: 'Min',
  more: 'Up',
  less: 'Down',
  departure: 'Departure',
  now: 'Now',
  crossing: 'Crossing',
  arrival: 'Arrival',
  board: 'The board on the quay',
  level: (level, at, of) => `Level ${level}, task ${at} of ${of}`,
  scene: (time) => `The ferry quay with the big clock, the ferry and the cars. ${handsSaid(time, 'en')}`,
  clockFace: (time) => `The clock. ${handsSaid(time, 'en')}`,
  said: (time) => handsSaid(time, 'en'),
};

export const WORDS = { nb, en };
export type Said = typeof nb;
