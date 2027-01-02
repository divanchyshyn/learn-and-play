import type { Language } from '../../language';
import { problemOf, problemText } from '../../maths';
import { balanceLesson, lessonOf, partsLesson } from '../../teach';
import type { Lesson } from '../../teach';
import { rightAnswer } from './rules';
import type { Answer, Order, Outcome } from './rules';

/** The picture that helps, when `start` is what hangs there at the second try. */
export function lessonFor(order: Order, start: Answer, language: Language): Lesson {
  if (order.kind === 'release' || order.kind === 'off') return lessonOf(order.problem, language);
  if (order.kind === 'balance') return balanceLesson(order.known, ...order.against, language);
  const right = rightAnswer(order, start);
  if (order.kind === 'cut') {
    // One that fits and is not there yet.
    const weight = order.fish[right.find((i) => !start.includes(i)) ?? right[0]!]!;
    return lessonOf(problemOf('divide', weight, order.each), language);
  }
  if (order.boxes) return lessonOf(order.problem!, language);
  const weights = right.map((i) => order.fish[i]!);
  if (order.crate > 0 && weights.length === 1) return lessonOf(problemOf('plus', order.crate, weights[0]!, 'b'), language);
  const there = right.filter((i) => start.includes(i)).length;
  return partsLesson(order.goal, [...(order.crate > 0 ? [order.crate] : []), ...weights.slice(0, there)], weights.slice(there), language);
}

/** What the player has put together: `8 + 5`. */
export function sumOf(order: Order, answer: Answer): string {
  if (order.kind === 'release') return answer.length > 0 ? `${order.has} − ${answer[0]}` : String(order.has);
  const weights = answer.map((i) => order.fish[i]!);
  switch (order.kind) {
    case 'cut': return weights.join(', ');
    case 'off': return [order.has, ...weights].join(' − ');
    case 'balance': return `${[order.known, ...(weights.length > 0 ? weights : ['?'])].join(' + ')} = ${order.against.join(' + ')}`;
    case 'catch': return order.crate > 0 ? [order.crate, ...(weights.length > 0 ? weights : ['?'])].join(' + ') : weights.join(' + ');
  }
}

/** The catch that is right, as a sum: `8 + 5 = 13`. */
function equation(order: Exclude<Order, { kind: 'cut' }>, answer: Answer): string {
  if (order.kind === 'balance') return sumOf(order, answer);
  if (order.kind === 'catch' && order.boxes) return `${order.boxes.count} × ${order.boxes.each} = ${sumOf(order, answer)}`;
  if (order.kind === 'catch' && answer.length === 1 && order.crate > 0) return problemText(problemOf('plus', order.crate, order.goal - order.crate), String(order.goal));
  return `${sumOf(order, answer)} = ${order.goal}`;
}

const nb = {
  /** What the harbour asks for. */
  task: (order: Order): string => {
    switch (order.kind) {
      case 'cut': return `Fisken skal deles i biter på ${order.each} kg. Fang all fisk som går opp.`;
      case 'release': return `${order.has} fisk på 1 kg. Havna vil ha ${order.goal} kg. Hvor mange skal av?`;
      case 'off': return `${order.has} kg henger der. Havna vil ha ${order.goal} kg. Slipp resten.`;
      case 'balance': return 'Få vekta i balanse.';
      case 'catch':
        if (order.boxes) return `Havna vil ha ${order.boxes.count} kasser med ${order.boxes.each} kg i hver.`;
        return order.crate > 0 ? `Kassa veier ${order.crate} kg. Havna vil ha ${order.goal} kg i alt.` : `Havna vil ha akkurat ${order.goal} kg.`;
    }
  },
  /** The same on the green sign on the boat. */
  sign: (order: Order): string => {
    if (order.kind === 'cut') return `biter på ${order.each} kg`;
    if (order.kind === 'balance') return 'like mye';
    return order.kind === 'catch' && order.boxes ? `${order.boxes.count} × ${order.boxes.each} kg` : `${order.goal} kg`;
  },
  /** On the scale, when it has weighed. */
  scale: { right: 'AKKURAT', little: 'FOR LITE', much: 'FOR MYE', left: 'GÅR IKKE OPP', more: 'FOR FÅ' } satisfies Record<Outcome, string> as Record<Outcome, string>,
  solved: (order: Order, answer: Answer): string => (order.kind === 'cut' ? 'Akkurat! Ingenting ble til overs.' : `Akkurat! ${equation(order, answer)}`),
  /** The same line for the voice. */
  spoken: (line: string): string =>
    line.replaceAll(/ kg(?=[ .,])/g, ' kilo').replaceAll(' + ', ' pluss ').replaceAll(' − ', ' minus ').replaceAll(' × ', ' ganger ').replaceAll(' = ', ' er '),
  /** The question for the voice: here the sum is not in it. */
  asks: (order: Order): string => (order.kind === 'balance' ? `Få vekta i balanse. ${order.known} pluss hva er like mye som ${order.against.join(' pluss ')}?` : nb.task(order)),
  scene: (task: string): string => `En fiskebåt med fisk i sjøen under. ${task}`,
  level: (level: number, at: number, of: number): string => `Nivå ${level}, fangst ${at} av ${of}`,
  fish: 'Fisk',
  caught: 'Regnestykket',
  deliver: 'Lever fangsten',
  weigh: 'Slipp vekta',
  release: 'Slipp',
  off: 'Slipp fisken',
  unit: 'fisk',
};

const en: typeof nb = {
  task: (order) => {
    switch (order.kind) {
      case 'cut': return `The fish will be cut into pieces of ${order.each} kg. Catch every fish that leaves nothing over.`;
      case 'release': return `${order.has} fish of 1 kg. The harbour wants ${order.goal} kg. How many must go?`;
      case 'off': return `${order.has} kg hangs there. The harbour wants ${order.goal} kg. Let go of the rest.`;
      case 'balance': return 'Make the scale balance.';
      case 'catch':
        if (order.boxes) return `The harbour wants ${order.boxes.count} boxes with ${order.boxes.each} kg in each.`;
        return order.crate > 0 ? `The crate weighs ${order.crate} kg. The harbour wants ${order.goal} kg in all.` : `The harbour wants exactly ${order.goal} kg.`;
    }
  },
  sign: (order) => {
    if (order.kind === 'cut') return `${order.each} kg pieces`;
    if (order.kind === 'balance') return 'the same';
    return order.kind === 'catch' && order.boxes ? `${order.boxes.count} × ${order.boxes.each} kg` : `${order.goal} kg`;
  },
  scale: { right: 'JUST RIGHT', little: 'TOO LITTLE', much: 'TOO MUCH', left: 'LEFT OVER', more: 'TOO FEW' },
  solved: (order, answer) => (order.kind === 'cut' ? 'Exactly right! Nothing was left over.' : `Exactly right! ${equation(order, answer)}`),
  spoken: (line) =>
    line.replaceAll(/(\d+) kg(?=[ .,])/g, (_, n) => `${n} ${n === '1' ? 'kilo' : 'kilos'}`).replaceAll(' + ', ' plus ').replaceAll(' − ', ' minus ').replaceAll(' × ', ' times ').replaceAll(' = ', ' is '),
  asks: (order) => (order.kind === 'balance' ? `Make the scale balance. ${order.known} plus what is the same as ${order.against.join(' plus ')}?` : en.task(order)),
  scene: (task) => `A fishing boat with fish in the sea below. ${task}`,
  level: (level, at, of) => `Level ${level}, catch ${at} of ${of}`,
  fish: 'Fish',
  caught: 'The sum',
  deliver: 'Deliver the catch',
  weigh: 'Let the scale go',
  release: 'Let go',
  off: 'Let the fish go',
  unit: 'fish',
};

export const WORDS = { nb, en };
