import type { Text } from '../language';
import type { Equation } from './problem';
import type { Rng } from './random';

type Table = 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10;

export type SkillId =
  | 'bonds20' | 'plus20' | 'minus20' | 'missing20'
  | 'doubles' | 'halves'
  | 'bonds100' | 'plus100' | 'minus100' | 'missing100'
  | `table${Table}` | `divide${Table}`
  | 'money100' | 'round100' | 'estimate100'
  | 'plus1000' | 'minus1000' | 'money1000'
  // Without equations. Each topic has a file of its own in `topics/`.
  | 'line20' | 'line100' | 'balance20'
  | 'grid' | 'steps' | 'distance' | 'axes'
  | 'shapes' | 'compose' | 'mirror' | 'parts' | 'area'
  | 'build' | 'cubes' | 'views' | 'volume'
  | 'repeat' | 'fault' | 'skip2' | 'skip5' | 'skip10' | 'grow'
  | 'hours' | 'halfHours' | 'quarterHours' | 'minutes' | 'duration';

/** Skills are shown to adults, and paid, by topic. */
export type TopicId =
  | 'to20' | 'line' | 'to100' | 'doubling' | 'balance' | 'tables' | 'division' | 'money' | 'to1000' | 'estimating'
  | 'map' | 'shapes' | 'building' | 'patterns' | 'time';

/** In the order they are shown. */
export const TOPICS: Readonly<Record<TopicId, Text>> = {
  to20: { nb: 'Pluss og minus til 20', en: 'Plus and minus to 20' },
  line: { nb: 'Tallinja', en: 'The number line' },
  to100: { nb: 'Pluss og minus til 100', en: 'Plus and minus to 100' },
  doubling: { nb: 'Dobling og halvering', en: 'Doubling and halving' },
  balance: { nb: 'Like mye på begge sider', en: 'The same on both sides' },
  tables: { nb: 'Gangetabellen', en: 'Times tables' },
  division: { nb: 'Deling', en: 'Division' },
  money: { nb: 'Penger', en: 'Money' },
  to1000: { nb: 'Pluss og minus til 1000', en: 'Plus and minus to 1000' },
  estimating: { nb: 'Runde av og anslå', en: 'Rounding and estimating' },
  map: { nb: 'Kart og retning', en: 'Maps and directions' },
  shapes: { nb: 'Former', en: 'Shapes' },
  building: { nb: 'Bygge og se for seg', en: 'Building and picturing' },
  patterns: { nb: 'Mønstre', en: 'Patterns' },
  time: { nb: 'Klokka', en: 'Telling the time' },
};

/** The three things that grow side by side. Time belongs to `pattern`. */
export type Strand = 'number' | 'space' | 'pattern';
export const STRANDS: readonly Strand[] = ['number', 'space', 'pattern'];

export type Stage = 1 | 2 | 3 | 4;

/** Makes one equation for a fact. */
export type Maker = (rng: Rng) => Equation;

export interface Skill {
  id: SkillId;
  topic: TopicId;
  strand: Strand;
  /** How far up it is. See `docs/LEARNING.md`. */
  stage: Stage;
  /** Shown to adults. */
  name: Text;
  /** Every number in an equation is from 0 to this. It is 0 for a skill without equations. */
  max: number;
  /** Opens by itself when all of these stick. Those that no game is there for are passed over. */
  after: readonly SkillId[];
  /** What can be remembered, from easy to hard, with how to make a problem of it. Null when a game makes the task itself. */
  facts: ReadonlyMap<string, Maker | null>;
  /** The same facts in three equal parts: easy, middle and hard. Some of each must stick. */
  bands: readonly (readonly string[])[];
}

const BANDS = 3;

function bandsOf(facts: readonly string[]): string[][] {
  const start = (band: number): number => Math.ceil((band * facts.length) / BANDS);
  return Array.from({ length: BANDS }, (_, band) => facts.slice(start(band), start(band + 1))).filter((band) => band.length > 0);
}

export const defineSkill = (given: Omit<Skill, 'facts' | 'bands'>, facts: readonly (readonly [string, Maker | null])[]): Skill => ({
  ...given, facts: new Map(facts), bands: bandsOf(facts.map(([fact]) => fact)),
});

/**
 * A skill without equations: the game makes the task from the fact. The facts are sorts of tasks, from easy to hard, and at
 * least six, so that there are some of each. They are saved as `grid/corner`, so a name that players have met never gets a new meaning.
 */
export const practised = (given: Omit<Skill, 'facts' | 'bands' | 'max'>, facts: readonly string[]): Skill =>
  defineSkill({ ...given, max: 0 }, facts.map((fact) => [`${given.id}/${fact}`, null]));
