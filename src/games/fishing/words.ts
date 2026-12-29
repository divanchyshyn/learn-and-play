import type { Order, Outcome } from './rules';

const weightOf = (order: Order, caught: readonly number[]): number => caught.reduce((total, i) => total + order.fish[i]!, 0);

/** The fish the player has caught: `8 + 5`. */
export const sumOf = (order: Order, caught: readonly number[]): string => caught.map((i) => order.fish[i]!).join(order.kind === 'cut' ? ', ' : ' + ');

const tooHeavy = (order: Order, total: number): boolean => order.kind === 'exact' && total > order.scale;

/** What the scale shows: what hung there from the start, and then nothing until the catch is delivered. */
export function scaleText(order: Order, caught: readonly number[], outcome: Outcome | null): string {
  if (!outcome) return order.aboard.length > 0 && caught === order.aboard ? `${weightOf(order, order.aboard)} kg` : '? kg';
  if (outcome.kind === 'left') return `+ ${outcome.left} kg`;
  if (outcome.kind === 'more') return '…';
  return order.kind === 'cut' ? 'OK' : tooHeavy(order, outcome.total) ? `> ${order.scale} kg` : `${outcome.total} kg`;
}

/** The catch that is right, as a sum: `8 + 5 = 13`. */
const equation = (order: Order, caught: readonly number[], total: number): string =>
  `${order.kind === 'exact' && order.boxes ? `${order.boxes.count} × ${order.boxes.each}` : sumOf(order, caught)} = ${total}`;

const nb = {
  /** What the harbour asks for. */
  task: (order: Order): string => {
    if (order.kind === 'cut') return `Fisken skal deles i biter på ${order.each} kg. Fang all fisk som går opp.`;
    if (order.boxes) return `Havna vil ha ${order.boxes.count} kasser med ${order.boxes.each} kg i hver.`;
    const asks = `Havna vil ha akkurat ${order.goal} kg.`;
    return order.aboard.length > 0 ? `${asks} ${weightOf(order, order.aboard)} kg henger på vekta.` : asks;
  },
  /** The same on the green sign on the boat. */
  sign: (order: Order): string =>
    order.kind === 'cut' ? `biter på ${order.each} kg` : order.boxes ? `${order.boxes.count} × ${order.boxes.each} kg` : `${order.goal} kg`,
  /** What happened when it was delivered. */
  result: (order: Order, caught: readonly number[], outcome: Outcome): string => {
    switch (outcome.kind) {
      case 'right': return order.kind === 'cut' ? 'Akkurat! Ingenting ble til overs.' : `Akkurat! ${equation(order, caught, outcome.total)}`;
      case 'left': return `Fisken på ${outcome.weight} kg gir ${outcome.left} kg til overs.`;
      case 'more': return 'Alt går opp, men det er mer slik fisk i sjøen.';
      case 'weight':
        if (order.kind === 'exact' && tooHeavy(order, outcome.total)) return `Fangsten veier over ${order.scale} kg. Det er for mye.`;
        return `Fangsten veier ${outcome.total} kg. ${Math.abs(outcome.off)} kg for ${outcome.off < 0 ? 'lite' : 'mye'}.`;
    }
  },
  /** The same line for the voice. */
  spoken: (line: string): string =>
    line.replaceAll(/ kg(?=[ .,])/g, ' kilo').replaceAll(' + ', ' pluss ').replaceAll(' × ', ' ganger ').replace(' = ', ' er '),
  scene: (task: string): string => `En fiskebåt med fisk i sjøen under. ${task}`,
  level: (level: number, at: number, of: number): string => `Nivå ${level}, fangst ${at} av ${of}`,
  fish: 'Fisk',
  caught: 'Fanget',
  help: 'Hjelp',
  deliver: 'Lever fangsten',
  next: 'Neste',
};

const en: typeof nb = {
  task: (order) => {
    if (order.kind === 'cut') return `The fish will be cut into pieces of ${order.each} kg. Catch every fish that leaves nothing over.`;
    if (order.boxes) return `The harbour wants ${order.boxes.count} boxes with ${order.boxes.each} kg in each.`;
    const asks = `The harbour wants exactly ${order.goal} kg.`;
    return order.aboard.length > 0 ? `${asks} ${weightOf(order, order.aboard)} kg is on the scale.` : asks;
  },
  sign: (order) => (order.kind === 'cut' ? `${order.each} kg pieces` : order.boxes ? `${order.boxes.count} × ${order.boxes.each} kg` : `${order.goal} kg`),
  result: (order, caught, outcome) => {
    switch (outcome.kind) {
      case 'right': return order.kind === 'cut' ? 'Exactly right! Nothing was left over.' : `Exactly right! ${equation(order, caught, outcome.total)}`;
      case 'left': return `The fish of ${outcome.weight} kg leaves ${outcome.left} kg over.`;
      case 'more': return 'Nothing is left over, but there are more fish like that in the sea.';
      case 'weight':
        if (order.kind === 'exact' && tooHeavy(order, outcome.total)) return `The catch weighs over ${order.scale} kg. That is too much.`;
        return `The catch weighs ${outcome.total} kg. ${Math.abs(outcome.off)} kg too ${outcome.off < 0 ? 'little' : 'much'}.`;
    }
  },
  spoken: (line) =>
    line.replaceAll(/(\d+) kg(?=[ .,])/g, (_, n) => `${n} ${n === '1' ? 'kilo' : 'kilos'}`).replaceAll(' + ', ' plus ').replaceAll(' × ', ' times ').replace(' = ', ' is '),
  scene: (task) => `A fishing boat with fish in the sea below. ${task}`,
  level: (level, at, of) => `Level ${level}, catch ${at} of ${of}`,
  fish: 'Fish',
  caught: 'Caught',
  help: 'Help',
  deliver: 'Deliver the catch',
  next: 'Next',
};

export const WORDS = { nb, en };
