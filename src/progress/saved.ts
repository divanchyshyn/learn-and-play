import { isLanguage } from '../language';
import type { Language } from '../language';
import { emptyMemory, isSkillId, LATELY, MOST_BACK, MOST_POINTS, MOST_RUSHED, RESTS, skillOf } from '../maths';
import type { FactMemory, MathsMemory, SkillId, SkillRecord, SkillSwitches } from '../maths';
import { newShifts, readShifts } from '../shift/rules';
import type { Shifts } from '../shift/rules';
import { MOST_DAYS, readDay } from './days';
import type { Days } from './days';
import { FIRST_TANK, START_KRONER, TANK } from './pay';

/** What something costs, and how the price is put together. */
export interface Price {
  price: number;
  /**
   * `whole` is one price. `sum` is the part and the work of fitting it.
   * `several` is so many of the same. `less` is a price that is cut, so that the
   * numbers can be larger than what the player can earn.
   */
  made: { kind: 'whole' } | { kind: 'sum'; part: number; fitting: number } | { kind: 'several'; count: number; each: number } | { kind: 'less'; full: number; off: number };
}

export interface Vehicle {
  /** Parts that are bought and mounted, in the order they were bought. */
  parts: readonly string[];
  /** Finished and out in the harbour. */
  launched: boolean;
  /** The price of every part and paint that the player has seen. It stays until it is bought. */
  offers?: Readonly<Record<string, Price>>;
  /** Skills that were open at the last purchase. The next prices are made from them. */
  pricedFor?: readonly SkillId[];
  /** Paint that is bought. It can be put on again for free. */
  paints?: readonly string[];
  /** The one of them it is painted with. Left out: the paint it was built in. */
  paint?: string;
  /** What is left in the tank. Left out: the first tank, which is free. */
  fuel?: Fuel;
}

export interface Fuel {
  ml: number;
  /** Skills that were open when it was bought. The next litre is priced from them. */
  pricedFor?: readonly SkillId[];
}

/** Millilitres in the tank. */
export const fuelIn = (vehicle: Vehicle | undefined): number => vehicle?.fuel?.ml ?? FIRST_TANK;

/** Everything that is kept between visits. */
export interface Progress {
  kroner: number;
  vehicles: Readonly<Record<string, Vehicle>>;
  memory: MathsMemory;
  /** The level reached in each game, from 1. A game that is missing is at 1. */
  levels: Readonly<Record<string, number>>;
  /** Skills an adult has turned on or off. */
  switches: SkillSwitches;
  /** Places the player has found on a trip. */
  found: readonly string[];
  sound: boolean;
  /** Null until somebody chooses: then it is the language of the device. */
  language: Language | null;
  /** What was done each day, for the page for adults. */
  days: Days;
  /** The shift now, and what has to be known to make the next one. */
  shifts: Shifts;
}

/**
 * Raise this when the shape of `Progress` changes in a way old saves do not
 * fit, and add a step to MIGRATIONS. A new field with a default needs neither.
 */
export const VERSION = 1;

type Json = Record<string, unknown>;

/** MIGRATIONS[n] turns saved data of version n into version n + 1. */
const MIGRATIONS: Readonly<Record<number, (old: Json) => Json>> = {};

export function newProgress(): Progress {
  return { kroner: START_KRONER, vehicles: {}, memory: emptyMemory(), levels: {}, switches: {}, found: [], sound: true, language: null, days: {}, shifts: newShifts() };
}

export type Reading =
  /** `whole` is false when something was damaged and left out. */
  | { ok: true; progress: Progress; whole: boolean }
  | { ok: false; reason: 'damaged' | 'not-ours' | 'too-new' };

const APP = 'learn-and-play';

export function writeProgress(progress: Progress): string {
  return JSON.stringify({ app: APP, version: VERSION, progress });
}

const isObject = (value: unknown): value is Json => typeof value === 'object' && value !== null && !Array.isArray(value);
const isCount = (value: unknown): value is number => typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
/** Names of vehicles, parts, games and facts. */
const isName = (value: unknown): value is string => typeof value === 'string' && value.length > 0 && value.length <= 60;

/** One it is painted with but does not have is left out. */
function paintsOf({ paints, paint }: Json): Pick<Vehicle, 'paints' | 'paint'> {
  if (!Array.isArray(paints)) return {};
  const bought = [...new Set(paints.filter(isName))];
  return { paints: bought, ...(isName(paint) && bought.includes(paint) && { paint }) };
}

/** Null when it does not add up. */
function priceOf(entry: unknown): Price | null {
  if (!isObject(entry) || !isObject(entry.made) || !isCount(entry.price) || entry.price < 1) return null;
  const { price, made } = entry;
  const { kind, part, fitting, count, each, full, off } = made;
  if (kind === 'whole') return { price, made: { kind } };
  if (kind === 'sum' && isCount(part) && isCount(fitting) && part + fitting === price) return { price, made: { kind, part, fitting } };
  if (kind === 'several' && isCount(count) && isCount(each) && count * each === price) return { price, made: { kind, count, each } };
  if (kind === 'less' && isCount(full) && isCount(off) && full - off === price) return { price, made: { kind, full, off } };
  return null;
}

/** One that is damaged is left out, and made again. */
function offersOf({ offers }: Json): Pick<Vehicle, 'offers'> {
  if (!isObject(offers)) return {};
  return {
    offers: Object.fromEntries(Object.entries(offers).flatMap(([id, entry]): [string, Price][] => {
      const price = isName(id) ? priceOf(entry) : null;
      return price ? [[id, price]] : [];
    })),
  };
}

/** One skill's latest answers, or null when they make no sense. */
function recordOf(entry: unknown): SkillRecord | null {
  if (!isObject(entry) || typeof entry.answers !== 'string' || !/^[01]{0,10}$/.test(entry.answers) || !isCount(entry.until)) return null;
  const { answers, until, points, passed } = entry;
  // The last two are newer than the first saves that have the others.
  return { answers, until, points: isCount(points) ? Math.min(MOST_POINTS, points) : 0, passed: passed === true };
}

const isAnswers = (value: unknown): value is string => typeof value === 'string' && /^[01]*$/.test(value);

const skillsIn = (list: readonly unknown[]): SkillId[] => list.filter((id): id is SkillId => typeof id === 'string' && isSkillId(id));

function fuelOf({ fuel }: Json): Pick<Vehicle, 'fuel'> {
  if (!isObject(fuel) || !isCount(fuel.ml)) return {};
  return { fuel: { ml: Math.min(TANK, fuel.ml), ...(Array.isArray(fuel.pricedFor) && { pricedFor: skillsIn(fuel.pricedFor) }) } };
}

export function readProgress(text: string, version = VERSION, migrations = MIGRATIONS): Reading {
  let file: unknown;
  try {
    file = JSON.parse(text);
  } catch {
    return { ok: false, reason: 'damaged' };
  }
  if (!isObject(file) || file.app !== APP) return { ok: false, reason: 'not-ours' };
  if (!isCount(file.version) || file.version < 1 || !isObject(file.progress)) return { ok: false, reason: 'damaged' };
  if (file.version > version) return { ok: false, reason: 'too-new' };

  let data = file.progress;
  try {
    for (let from = file.version; from < version; from += 1) data = migrations[from]!(data);
  } catch {
    return { ok: false, reason: 'damaged' };
  }
  return { ok: true, ...clean(data) };
}

/** Keeps every part that is valid, and notes whether something was not. */
function clean(data: Json): { progress: Progress; whole: boolean } {
  let whole = true;
  /** Missing is fine, because it may be newer than the save. Wrong is not. */
  const field = <T>(value: unknown, valid: (value: unknown) => value is T, otherwise: T): T => {
    if (value === undefined) return otherwise;
    if (valid(value)) return value;
    whole = false;
    return otherwise;
  };
  const record = <T>(value: unknown, read: (name: string, entry: unknown) => T | null): Record<string, T> => {
    const entries = Object.entries(field(value, isObject, {})).flatMap(([name, entry]): [string, T][] => {
      const result = isName(name) ? read(name, entry) : null;
      if (result === null) whole = false;
      return result === null ? [] : [[name, result]];
    });
    return Object.fromEntries(entries);
  };
  const isBoolean = (value: unknown): value is boolean => typeof value === 'boolean';
  const isList = (value: unknown): value is unknown[] => Array.isArray(value);

  const empty = newProgress();
  const memory = field(data.memory, isObject, {});
  const facts = record(memory.facts, (_, entry): FactMemory | null =>
    isObject(entry) && isCount(entry.strength) && entry.strength <= 5 && isCount(entry.last) ? { strength: entry.strength, last: entry.last } : null,
  );
  // Counting from the latest fact keeps the pauses right even if the counter is damaged.
  const latest = Math.max(0, ...Object.values(facts).map((fact) => fact.last));
  const tasks = field(memory.tasks, isCount, 0);
  const recent = Object.entries(record(memory.recent, (_, entry) => recordOf(entry))).filter(([id]) => isSkillId(id));
  const back = field(memory.back, isList, []).flatMap((entry): MathsMemory['back'][number][] => {
    if (!isObject(entry) || typeof entry.skill !== 'string' || !isSkillId(entry.skill) || !isName(entry.fact) || !isCount(entry.task)) return [];
    // A fact that a skill no longer has cannot be asked for.
    return skillOf(entry.skill).facts.has(entry.fact) ? [{ skill: entry.skill, fact: entry.fact, task: Math.min(tasks, entry.task) }] : [];
  });

  const progress: Progress = {
    kroner: field(data.kroner, isCount, 0),
    vehicles: record(data.vehicles, (_, entry): Vehicle | null =>
      isObject(entry) && isList(entry.parts) && entry.parts.every(isName)
        ? {
            parts: [...new Set(entry.parts)],
            launched: entry.launched === true,
            ...offersOf(entry),
            ...paintsOf(entry),
            ...fuelOf(entry),
            ...(isList(entry.pricedFor) && { pricedFor: skillsIn(entry.pricedFor) }),
          }
        : null,
    ),
    memory: {
      solved: Math.max(latest, field(memory.solved, isCount, 0)),
      facts,
      // A skill that was renamed or removed is left out in silence: it is not damage.
      opened: [...new Set([...empty.memory.opened, ...field(memory.opened, isList, []).filter((id) => typeof id === 'string' && isSkillId(id))])] as MathsMemory['opened'],
      tasks,
      lately: field(memory.lately, isAnswers, '').slice(-LATELY),
      // It never rests longer than it would have if it began now.
      recent: Object.fromEntries(recent.map(([id, { answers, until }]) => [id, { answers, until: Math.min(until, tasks + RESTS) }])),
      back: back.slice(-MOST_BACK),
      rushed: Math.min(MOST_RUSHED, field(memory.rushed, isCount, 0)),
    },
    levels: record(data.levels, (_, entry) => (isCount(entry) && entry >= 1 ? entry : null)),
    switches: Object.fromEntries(Object.entries(record(data.switches, (_, entry) => (isBoolean(entry) ? entry : null))).filter(([id]) => isSkillId(id))),
    found: [...new Set(field(data.found, isList, []).filter(isName))],
    sound: field(data.sound, isBoolean, true),
    // A language this version does not have is not damage.
    language: isLanguage(data.language) ? data.language : null,
    days: Object.fromEntries(Object.entries(record(data.days, readDay)).sort(([a], [b]) => (a < b ? -1 : 1)).slice(-MOST_DAYS)),
    // Damage here is not worth a word: the next shift is made from what is left.
    shifts: readShifts(data.shifts),
  };
  return { progress, whole };
}
