import { legsOf, tellable } from './rules';
import type { Link, Way } from './rules';
import { legText, WORDS, wayText } from './words';

export interface Lines {
  /** What is written. */
  lines: readonly string[];
  /** The same for the voice and a screen reader. */
  says: string;
}

/** What is written and said beside what the board shows: the first part, and what is left. Never the answer. */
export function helpLines(way: Way, t: (typeof WORDS)['nb']): Lines {
  const [known, rest] = legsOf(way);
  const told = tellable(way);
  const lines = [...(told.known ? [legText(known)] : []), ...(told.rest ? [legText(rest, true)] : [])];
  return { lines, says: [...lines.map((line) => t.spoken(line.endsWith('?') ? line : `${line}.`)), ...(told.rest ? [] : [way.sign === '+' ? t.rest : t.takeRest])].join(' ') };
}

/** How it is done, when the vehicle drives by itself. `link` is the ladder or the snake it comes to: the ladder is locked. */
export function showLines(way: Way, link: Link | undefined, t: (typeof WORDS)['nb']): Lines {
  const legs = legsOf(way).map((leg) => legText(leg));
  const whole = `${wayText(way)} = ${way.end}`;
  const then = link ? [link.to > way.end ? t.locked : t.slides(link)] : [];
  return { lines: [whole, ...then], says: [...[...legs, whole].map((line) => t.spoken(`${line}.`)), ...then].join(' ') };
}
