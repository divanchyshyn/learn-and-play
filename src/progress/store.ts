import { createStore } from 'zustand/vanilla';
import { INSTALLED } from '../games/installed';
import { choosePractice, chooseProblems, createRng, isSkillId, remember } from '../maths';
import type { Language } from '../language';
import type { Course, MathsMemory, Practice, Problem, SkillId, Solved } from '../maths';
import { addSeconds, addTask, dateOf } from './days';
import type { Days } from './days';
import { payFor, TANK } from './pay';
import { fuelIn, newProgress, readProgress, writeProgress } from './saved';
import type { Price, Progress, Reading } from './saved';
import type { Reward, Shifts } from '../shift/rules';

export type SaveStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem' | 'key' | 'length'>;

export const SAVE_KEY = 'learnAndPlay:progress';
/** A save that could not be read whole is kept here, so that nothing is lost for good. */
export const DAMAGED_KEY = 'learnAndPlay:damaged';

/** Saved keys of the old games, removed the first time the new app starts. */
const OLD_KEYS = /^(shop|soundLabyrinth|lydLabyrint|wordFishing|ordfiske|cardBattle|numberLineHop|tierhopp):|^kortkrig-/;

export interface Payment {
  /** Kroner earned. */
  kroner: number;
  /** Skills that opened because of this. */
  opened: readonly SkillId[];
}

export interface PaintPurchase {
  vehicle: string;
  paint: string;
  price: number;
  solved?: readonly Solved[];
}

export interface FuelPurchase {
  vehicle: string;
  /** Millilitres. */
  ml: number;
  price: number;
  solved?: readonly Solved[];
}

export interface Purchase {
  vehicle: string;
  part: string;
  price: number;
  /** The sums in the bill. The memory learns from them, but they are not paid: the part is the reward. */
  solved?: readonly Solved[];
}

export interface Setting {
  /** Skills that can be practised here. Tests may pretend that there are more games. */
  installed?: ReadonlySet<SkillId>;
  /** The date where the player is. */
  today?: () => string;
}

/**
 * The one place that holds progress. `storage` may be null, blocked or full:
 * everything then works until the page is closed. So it does when the save comes
 * from a newer version of the app, which is then left as it is.
 */
export function createProgress(storage: SaveStorage | null, { installed = INSTALLED, today = () => dateOf(new Date()) }: Setting = {}) {
  const attempt = <T>(action: (storage: SaveStorage) => T): T | null => {
    try {
      return storage && action(storage);
    } catch {
      return null;
    }
  };

  /** An old version, still open or kept for offline use, must not write over a newer save. */
  let newer = false;

  const load = (): Progress => {
    const text = attempt((from) => from.getItem(SAVE_KEY));
    if (text === null) {
      attempt((from) => {
        const keys = Array.from({ length: from.length }, (_, i) => from.key(i));
        keys.forEach((key) => key !== null && OLD_KEYS.test(key) && from.removeItem(key));
      });
      return newProgress();
    }
    const reading = readProgress(text);
    newer = !reading.ok && reading.reason === 'too-new';
    if (newer) return newProgress();
    if (!reading.ok || !reading.whole) attempt((to) => to.setItem(DAMAGED_KEY, text));
    return reading.ok ? reading.progress : newProgress();
  };

  const store = createStore<Progress>()(load);
  /** What was in the storage when this page last looked. */
  let latest = attempt((from) => from.getItem(SAVE_KEY));
  const save = (): void => {
    if (newer) return;
    const text = writeProgress(store.getState());
    attempt((to) => {
      to.setItem(SAVE_KEY, text);
      // Only when there was room for it. Otherwise the old save would look like news from another page.
      latest = text;
    });
  };
  save();
  let following = false;
  store.subscribe(() => {
    if (!following) save();
  });

  /** Takes over what another tab has saved, so that two open tabs do not undo each other. */
  const follow = (text: string | null): void => {
    latest = text;
    const reading = text === null ? null : readProgress(text);
    if (reading?.ok === false && reading.reason === 'too-new') newer = true;
    if (!reading?.ok || !reading.whole) return;
    following = true;
    store.setState(reading.progress, true);
    following = false;
  };

  /**
   * What every change begins with. Another page may have saved without this one hearing of it, as when the browser had put this
   * one to sleep, and its save must not be written over.
   */
  const get = (): Progress => {
    if (!newer) {
      const text = attempt((from) => from.getItem(SAVE_KEY));
      if (text !== null && text !== latest) follow(text);
    }
    return store.getState();
  };
  /** For looking only, also while a picture is made. */
  const now = store.getState;
  const course = (): Course => ({ installed, switches: now().switches });
  /** What a task leaves behind, whether a game or a bill had it. */
  const learn = (solved: readonly Solved[]): { memory: MathsMemory; days: Days } => {
    const { memory, days } = get();
    return { memory: remember(memory, solved, course()), days: addTask(days, today(), solved) };
  };

  return {
    store,
    course,
    follow,

    /**
     * Games call this when a task has ended, with every problem in it. It
     * updates the memory and pays, for `paid` of them at most. Nothing is ever taken away.
     */
    solveTask(solved: readonly Solved[], paid?: number): Payment {
      const before = get();
      const learned = learn(solved);
      const kroner = payFor(solved, paid);
      store.setState({ ...learned, kroner: before.kroner + kroner });
      return { kroner, opened: learned.memory.opened.filter((id) => !before.memory.opened.includes(id)) };
    },

    /** Problems that suit the player now, for these skills. */
    chooseProblems(skills: readonly SkillId[], count: number, seed: number | string): Problem[] {
      return chooseProblems({ memory: now().memory, course: course(), skills, count, rng: createRng(seed) });
    },

    /** The same for skills without equations: what to practise, and the game makes the task. */
    choosePractice(skills: readonly SkillId[], count: number, seed: number | string): Practice[] {
      return choosePractice({ memory: now().memory, course: course(), skills, count, rng: createRng(seed) });
    },

    /** What a shift changes. The rules are in `src/shift/rules.ts`. */
    changeShifts(change: (shifts: Shifts) => Shifts): void {
      const { shifts } = get();
      const changed = change(shifts);
      if (changed !== shifts) store.setState({ shifts: changed });
    },

    /** Pays for finished shifts, in kroner or as fuel in the tank of a launched vehicle, and remembers it in the shift, to be told. */
    rewardShift(reward: Reward): void {
      const { shifts, kroner, vehicles } = get();
      const paid: Shifts = { ...shifts, unpaid: 0, now: shifts.now && { ...shifts.now, reward } };
      if (reward.kind === 'kroner') return store.setState({ shifts: paid, kroner: kroner + reward.kroner });
      const built = vehicles[reward.vehicle];
      if (!built?.launched) return;
      const fuel = { ...built.fuel, ml: Math.min(TANK, fuelIn(built) + reward.ml) };
      store.setState({ shifts: paid, vehicles: { ...vehicles, [reward.vehicle]: { ...built, fuel } } });
    },

    /** Time with the page in sight, for the adults. It is never shown to the player, and gives nothing. */
    spend(seconds: number): void {
      if (!Number.isSafeInteger(seconds) || seconds <= 0) return;
      // This runs as the page goes away too. It must not bring back what was deleted, or write over what another page saved.
      if (storage && attempt((from) => from.getItem(SAVE_KEY)) === null) return;
      store.setState({ days: addSeconds(get().days, today(), seconds) });
    },

    levelOf: (game: string): number => now().levels[game] ?? 1,

    /** Remembers the highest level reached. It never goes down. */
    reachLevel(game: string, level: number): void {
      const { levels } = get();
      if (level > (levels[game] ?? 1)) store.setState({ levels: { ...levels, [game]: level } });
    },

    /** Remembers prices the player has seen, for parts and paint, so that they stay until they are bought. */
    keepOffers(vehicle: string, offers: readonly (Price & { part: string })[]): void {
      const { vehicles } = get();
      const built = vehicles[vehicle] ?? { parts: [], launched: false };
      const isKept = ({ part, price, made }: Price & { part: string }): boolean => JSON.stringify(built.offers?.[part]) === JSON.stringify({ price, made });
      const fresh = offers.filter((offer) => !isKept(offer));
      if (fresh.length === 0) return;
      const added = Object.fromEntries(fresh.map(({ part, price, made }) => [part, { price, made }]));
      store.setState({ vehicles: { ...vehicles, [vehicle]: { ...built, offers: { ...built.offers, ...added } } } });
    },

    /** Pays for a part and mounts it. False, and nothing happens, when there are too few kroner or it is there already. */
    buyPart({ vehicle, part, price, solved = [] }: Purchase): boolean {
      const { kroner, vehicles } = get();
      const built = vehicles[vehicle] ?? { parts: [], launched: false };
      const { parts } = built;
      if (!Number.isSafeInteger(price) || price < 0 || price > kroner || parts.includes(part)) return false;
      const { memory, days } = learn(solved);
      store.setState({ kroner: kroner - price, memory, days, vehicles: { ...vehicles, [vehicle]: { ...built, parts: [...parts, part], pricedFor: memory.opened } } });
      return true;
    },

    /** Pays for paint and puts it on a launched vehicle. False, and nothing happens, when there are too few kroner or it is bought already. */
    buyPaint({ vehicle, paint, price, solved = [] }: PaintPurchase): boolean {
      const { kroner, vehicles } = get();
      const built = vehicles[vehicle];
      const { paints = [] } = built ?? {};
      if (!built?.launched || !Number.isSafeInteger(price) || price < 0 || price > kroner || paints.includes(paint)) return false;
      const { memory, days } = learn(solved);
      store.setState({ kroner: kroner - price, memory, days, vehicles: { ...vehicles, [vehicle]: { ...built, paints: [...paints, paint], paint, pricedFor: memory.opened } } });
      return true;
    },

    /** Paints it with something that is bought already, or as it was built. It costs nothing. */
    wearPaint(vehicle: string, paint: string | null): void {
      const { vehicles } = get();
      const built = vehicles[vehicle];
      if (!built || (paint !== null && !built.paints?.includes(paint))) return;
      store.setState({ vehicles: { ...vehicles, [vehicle]: { ...built, paint: paint ?? undefined } } });
    },

    /**
     * Pays for fuel and fills it on a launched vehicle. False, and nothing happens, when there are too few kroner or
     * too little room in the tank. The prices of parts and paint stay as they are.
     */
    buyFuel({ vehicle, ml, price, solved = [] }: FuelPurchase): boolean {
      const { kroner, vehicles } = get();
      const built = vehicles[vehicle];
      const filled = fuelIn(built) + ml;
      if (!built?.launched || !Number.isSafeInteger(ml) || ml <= 0 || filled > TANK || !Number.isSafeInteger(price) || price < 0 || price > kroner) return false;
      const { memory, days } = learn(solved);
      store.setState({ kroner: kroner - price, memory, days, vehicles: { ...vehicles, [vehicle]: { ...built, fuel: { ml: filled, pricedFor: memory.opened } } } });
      return true;
    },

    /** Uses whole millilitres of what is in the tank. It is never less than empty. */
    burnFuel(vehicle: string, ml: number): void {
      const { vehicles } = get();
      const built = vehicles[vehicle];
      if (!built?.launched || !Number.isSafeInteger(ml) || ml <= 0) return;
      store.setState({ vehicles: { ...vehicles, [vehicle]: { ...built, fuel: { ...built.fuel, ml: Math.max(0, fuelIn(built) - ml) } } } });
    },

    /** Remembers a place that was found on a trip. True the first time. */
    find(place: string): boolean {
      const { found } = get();
      if (found.includes(place)) return false;
      store.setState({ found: [...found, place] });
      return true;
    },

    launchVehicle(vehicle: string): void {
      const { vehicles } = get();
      const built = vehicles[vehicle] ?? { parts: [] };
      store.setState({ vehicles: { ...vehicles, [vehicle]: { ...built, launched: true } } });
    },

    /** An adult's choice: on, off, or null to let the unlock order decide. */
    switchSkills(skills: readonly SkillId[], on: boolean | null): void {
      const rest = Object.entries(get().switches).filter(([id]) => isSkillId(id) && !skills.includes(id));
      store.setState({ switches: Object.fromEntries([...rest, ...(on === null ? [] : skills.map((id) => [id, on]))]) });
    },

    setSound(sound: boolean): void {
      store.setState({ sound });
    },

    setLanguage(language: Language): void {
      store.setState({ language });
    },

    /** The text of a file for another device. */
    exportFile: (): string => writeProgress(get()),

    /** Replaces all progress with a file, but for the language of this device, or changes nothing when the file is not whole. */
    importFile(text: string): { ok: true } | { ok: false; reason: Extract<Reading, { ok: false }>['reason'] } {
      const reading = readProgress(text);
      if (!reading.ok) return { ok: false, reason: reading.reason };
      if (!reading.whole) return { ok: false, reason: 'damaged' };
      store.setState({ ...reading.progress, language: get().language }, true);
      return { ok: true };
    },

  };
}

export type ProgressStore = ReturnType<typeof createProgress>;
