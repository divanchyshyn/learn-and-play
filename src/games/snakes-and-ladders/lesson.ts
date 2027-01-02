import type { Link, Way } from './rules';
import { legText, WORDS } from './words';

export interface Lines {
  /** What is written. */
  lines: readonly string[];
  /** The same for the voice and a screen reader. */
  says: string;
}

/** What is written and said beside what the board shows: the first part, and what is left. Never the answer. */
export function helpLines({ legs: [known, rest], load, end }: Way, t: (typeof WORDS)['nb']): Lines {
  // The equal parts can happen to be as many as the answer. A number that is in the question is no secret.
  const secret = !load.includes(end) && known.by.split(' × ').map(Number).includes(end);
  const lines = [...(secret ? [] : [legText(known)]), legText(rest, true)];
  return { lines, says: lines.map((line) => t.spoken(line.endsWith('?') ? line : `${line}.`)).join(' ') };
}

/** How it is done, when the vehicle drives by itself. `link` is the ladder or the snake it comes to: the ladder is locked. */
export function showLines(way: Way, link: Link | undefined, t: (typeof WORDS)['nb']): Lines {
  const legs = way.legs.map((leg) => legText(leg));
  const whole = `${way.text} = ${way.end}`;
  const then = link ? [link.to > way.end ? t.locked : t.slides(link)] : [];
  return { lines: [...(way.use.second === '×' ? [whole] : legs), ...then], says: [...[...legs, whole].map((line) => t.spoken(`${line}.`)), ...then].join(' ') };
}
