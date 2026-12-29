import type { Order, Outcome } from './rules';

const weightOf = (order: Order, caught: readonly number[]): number => caught.reduce((total, i) => total + order.fish[i]!, 0);

/** What the harbour asks for. */
export function task(order: Order): string {
  if (order.kind === 'cut') return `Fisken skal deles i biter på ${order.each} kg. Fang all fisk som går opp.`;
  if (order.boxes) return `Havna vil ha ${order.boxes.count} kasser med ${order.boxes.each} kg i hver.`;
  const asks = `Havna vil ha akkurat ${order.goal} kg.`;
  return order.aboard.length > 0 ? `${asks} ${weightOf(order, order.aboard)} kg henger på vekta.` : asks;
}

/** The same on the green sign on the boat. */
export const sign = (order: Order): string =>
  order.kind === 'cut' ? `biter på ${order.each} kg` : order.boxes ? `${order.boxes.count} × ${order.boxes.each} kg` : `${order.goal} kg`;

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

/** What happened when it was delivered. */
export function result(order: Order, caught: readonly number[], outcome: Outcome): string {
  switch (outcome.kind) {
    case 'right':
      if (order.kind === 'cut') return 'Akkurat! Ingenting ble til overs.';
      return `Akkurat! ${order.boxes ? `${order.boxes.count} × ${order.boxes.each}` : sumOf(order, caught)} = ${outcome.total}`;
    case 'left': return `Fisken på ${outcome.weight} kg gir ${outcome.left} kg til overs.`;
    case 'more': return 'Alt går opp, men det er mer slik fisk i sjøen.';
    case 'weight':
      if (order.kind === 'exact' && tooHeavy(order, outcome.total)) return `Fangsten veier over ${order.scale} kg. Det er for mye.`;
      return `Fangsten veier ${outcome.total} kg. ${Math.abs(outcome.off)} kg for ${outcome.off < 0 ? 'lite' : 'mye'}.`;
  }
}

/** The same line for the voice. */
export const spoken = (line: string): string =>
  line.replaceAll(/ kg(?=[ .,])/g, ' kilo').replaceAll(' + ', ' pluss ').replaceAll(' × ', ' ganger ').replace(' = ', ' er ');
