import type { Bill } from './rules';

/** Names of vehicles and parts come from the vehicles, in the same language. */
const nb = {
  choosePart: 'Velg en del.',
  earnMore: (name: string, price: number, lacks: number): string => `${name}: ${price} kr. Tjen ${lacks} kr til.`,
  earn: 'Tjen kroner',
  lifting: (part: string): string => `${part} heises på plass.`,
  finished: (vehicle: string): string => `${vehicle} er ferdig.`,
  build: (vehicle: string): string => `Bygg ${vehicle.toLowerCase()}`,
  paint: (vehicle: string): string => `Mal ${vehicle.toLowerCase()}`,
  choosePaint: 'Velg maling',
  next: 'Neste',
  previous: 'Forrige',
  mounted: (parts: readonly string[]): string => `Montert: ${parts.join(', ')}.`,
  onSlip: (vehicle: string): string => `${vehicle} på slippen.`,
  inCrane: (part: string): string => `I krana: ${part}.`,

  chooseColour: 'Velg en farge.',
  colour: (name: string): string => `Fargen er ${name.toLowerCase()}.`,
  paintName: (colour: string): string => `${colour} maling`,
  tins: 'spann',
  labour: 'Arbeid',

  asks: ({ way, price, given, made }: Bill): string => {
    if (way === 'change') return `Du gir ${given} kr. Legg det du får tilbake.`;
    if (way === 'rest') return `${given} kr er betalt. Legg resten.`;
    return made.kind === 'whole' ? `Legg ${price} kr.` : 'Legg det alt koster.';
  },
  /** What was wrong with the money. What is paid already stays in the line, or the amount to lay cannot be found again. */
  answer: ({ way, given }: Pick<Bill, 'way' | 'given'>, off: number): string => {
    const by = Math.abs(off);
    if (way === 'change') return `Du gir ${given} kr. Du får ${by} kr for ${off < 0 ? 'lite' : 'mye'} tilbake.`;
    const wrong = off < 0 ? `Det mangler ${by} kr.` : `Det er ${by} kr for mye.`;
    return way === 'rest' ? `${given} kr er betalt. ${wrong}` : wrong;
  },
  mounting: 'Montering',
  each: (price: number): string => `${price} kr hver`,
  discount: 'Avslag',
  counter: 'Disken',
  onCounter: (total: number): string => `På disken: ${total} kr`,
  takeBack: (value: number): string => `Ta tilbake ${value} kr`,
  money: 'Penger',
  lay: (value: number): string => `Legg ${value} kr`,
  back: 'Tilbake',
  help: 'Hjelp',
  pay: 'Betal',
  picture: (at: number, of: number): string => `Bilde ${at} av ${of}. Vis neste`,
};

const en: typeof nb = {
  choosePart: 'Choose a part.',
  earnMore: (name, price, lacks) => `${name}: ${price} kr. Earn ${lacks} kr more.`,
  earn: 'Earn kroner',
  // Right for one engine and for many batteries.
  lifting: (part) => `The crane lifts the ${part.toLowerCase()} into place.`,
  finished: (vehicle) => `${vehicle} is finished.`,
  build: (vehicle) => `Build ${vehicle.toLowerCase()}`,
  paint: (vehicle) => `Paint ${vehicle.toLowerCase()}`,
  choosePaint: 'Choose paint',
  next: 'Next',
  previous: 'Previous',
  mounted: (parts) => `Mounted: ${parts.join(', ')}.`,
  onSlip: (vehicle) => `${vehicle} on the slipway.`,
  inCrane: (part) => `In the crane: ${part}.`,

  chooseColour: 'Choose a colour.',
  colour: (name) => `The colour is ${name.toLowerCase()}.`,
  paintName: (colour) => `${colour} paint`,
  tins: 'tins',
  labour: 'Painting',

  asks: ({ way, price, given, made }) => {
    if (way === 'change') return `You hand over ${given} kr. Put down the change you get back.`;
    if (way === 'rest') return `${given} kr is paid. Put down the rest.`;
    return made.kind === 'whole' ? `Put down ${price} kr.` : 'Put down what it all costs.';
  },
  answer: ({ way, given }, off) => {
    const by = Math.abs(off);
    if (way === 'change') return `You hand over ${given} kr. You get back ${by} kr too ${off < 0 ? 'little' : 'much'}.`;
    const wrong = off < 0 ? `${by} kr is missing.` : `That is ${by} kr too much.`;
    return way === 'rest' ? `${given} kr is paid. ${wrong}` : wrong;
  },
  mounting: 'Fitting',
  each: (price) => `${price} kr each`,
  discount: 'Discount',
  counter: 'The counter',
  onCounter: (total) => `On the counter: ${total} kr`,
  takeBack: (value) => `Take back ${value} kr`,
  money: 'Money',
  lay: (value) => `Put down ${value} kr`,
  back: 'Back',
  help: 'Help',
  pay: 'Pay',
  picture: (at, of) => `Picture ${at} of ${of}. Show the next one`,
};

export const WORDS = { nb, en };
