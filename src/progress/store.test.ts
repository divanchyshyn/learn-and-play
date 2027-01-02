import { describe, expect, it } from 'vitest';
import { emptyMemory, HOWS, openSkills, problemOf, resting, SKILL_IDS, SKILLS } from '../maths';
import type { How } from '../maths';
import wellUsed from '../test/saves/well-used.json';
import { countOf, dateOf, MOST_DAYS } from './days';
import { FIRST_TANK, payFor, START_KRONER, TANK, worthOf } from './pay';
import { fuelIn, newProgress, readProgress, VERSION, writeProgress } from './saved';
import { createProgress, DAMAGED_KEY, SAVE_KEY } from './store';
import type { SaveStorage } from './store';

function memoryStorage(saved: Record<string, string> = {}): SaveStorage & { saved: Map<string, string> } {
  const map = new Map(Object.entries(saved));
  return {
    saved: map,
    get length() {
      return map.size;
    },
    key: (i) => [...map.keys()][i] ?? null,
    getItem: (key) => map.get(key) ?? null,
    setItem: (key, value) => void map.set(key, value),
    removeItem: (key) => void map.delete(key),
  };
}

const sum = problemOf('plus', 7, 8);
const product = problemOf('times', 7, 8);

/** Progress with something in every field. */
function played(storage: SaveStorage | null = memoryStorage()) {
  const progress = createProgress(storage);
  progress.solveTask([{ problem: sum, how: 'alone' }, { problem: product, how: 'helped' }]);
  progress.reachLevel('rover', 3);
  progress.buyPart({ vehicle: 'tugboat', part: 'hull', price: 6 });
  progress.switchSkills(['table7'], true);
  progress.launchVehicle('tugboat');
  progress.burnFuel('tugboat', 700);
  progress.find('wreck');
  progress.setSound(false);
  return progress;
}

describe('pay', () => {
  it('pays all of it for what was done alone, half for help, and nothing for what the game did', () => {
    const paid = (how: How) => createProgress(null).solveTask([{ problem: sum, how }]).kroner;
    expect(HOWS.map(paid)).toEqual([5, Math.ceil(worthOf('plus20') / 2), 0, 0]);
  });

  it('rounds up once for a task, not for every problem in it', () => {
    expect(payFor([sum, sum].map((problem) => ({ problem, how: 'helped' })))).toBe(worthOf('plus20'));
  });

  it('pays for every problem in a task, from the shared table', () => {
    const progress = createProgress(null);
    const payment = progress.solveTask([{ problem: sum, how: 'alone' }, { problem: product, how: 'alone' }]);
    expect(payment.kroner).toBe(worthOf('plus20') + worthOf('table7'));
    expect(progress.store.getState().kroner).toBe(START_KRONER + payment.kroner);
    expect(progress.store.getState().memory.solved).toBe(2);
  });

  it('pays for three problems in a task, the dearest, and remembers them all', () => {
    const progress = createProgress(null);
    const solved = [sum, sum, sum, sum, product].map((problem) => ({ problem, how: 'alone' as const }));
    expect(progress.solveTask(solved).kroner).toBe(worthOf('table7') + 2 * worthOf('plus20'));
    expect(progress.store.getState().memory.solved).toBe(5);
    expect(progress.solveTask(solved, 1).kroner).toBe(worthOf('table7'));
  });

  it('pays something for every skill', () => {
    for (const { id } of SKILLS) expect(worthOf(id), id).toBeGreaterThan(0);
  });

  it('tells which skills opened', () => {
    const progress = createProgress(null);
    const opened = Array.from({ length: 100 }, (_, seed) =>
      progress.solveTask(progress.chooseProblems(['bonds20', 'plus20', 'minus20'], 1, seed).map((problem) => ({ problem, how: 'alone' }))).opened,
    ).flat();
    expect(opened).toContain('plus100');
    expect(new Set(opened).size).toBe(opened.length);
  });
});

describe('levels and vehicles', () => {
  it('keeps the highest level', () => {
    const progress = createProgress(null);
    expect(progress.levelOf('rover')).toBe(1);
    progress.reachLevel('rover', 4);
    progress.reachLevel('rover', 2);
    expect(progress.levelOf('rover')).toBe(4);
  });

  it('sells a part once, and only when there is enough', () => {
    const progress = createProgress(null);
    progress.solveTask([{ problem: sum, how: 'alone' }]);
    expect(progress.buyPart({ vehicle: 'tugboat', part: 'hull', price: START_KRONER + worthOf('plus20') + 1 })).toBe(false);
    expect(progress.buyPart({ vehicle: 'tugboat', part: 'hull', price: 2 })).toBe(true);
    expect(progress.buyPart({ vehicle: 'tugboat', part: 'hull', price: 0 })).toBe(false);
    // Prices for the next part are made from what is open now, and the sums are remembered.
    expect(progress.store.getState().vehicles.tugboat!.pricedFor).toEqual(progress.store.getState().memory.opened);
    progress.buyPart({ vehicle: 'tugboat', part: 'mast', price: 0, solved: [{ problem: product, how: 'alone' }] });
    expect(progress.store.getState().memory.solved).toBe(2);
    progress.launchVehicle('tugboat');
    expect(progress.store.getState()).toMatchObject({ kroner: START_KRONER + worthOf('plus20') - 2, vehicles: { tugboat: { parts: ['hull', 'mast'], launched: true } } });
  });
});

describe('fuel', () => {
  const launched = () => {
    const progress = createProgress(null);
    progress.launchVehicle('tugboat');
    return progress;
  };
  const tank = (progress: ReturnType<typeof createProgress>) => fuelIn(progress.store.getState().vehicles.tugboat);

  it('is free the first time, is used up, and is never less than nothing', () => {
    const progress = launched();
    expect(tank(progress)).toBe(FIRST_TANK);
    progress.burnFuel('tugboat', 500);
    expect(tank(progress)).toBe(FIRST_TANK - 500);
    progress.burnFuel('tugboat', TANK);
    expect(tank(progress)).toBe(0);
    for (const ml of [-5, 0.5, NaN]) progress.burnFuel('tugboat', ml);
    expect(tank(progress)).toBe(0);
  });

  it('is sold when there is room and enough kroner, and moves no other price', () => {
    const progress = launched();
    progress.burnFuel('tugboat', FIRST_TANK);
    expect(progress.buyFuel({ vehicle: 'tugboat', ml: 2000, price: START_KRONER + 1 })).toBe(false);
    expect(progress.buyFuel({ vehicle: 'tugboat', ml: TANK + 1, price: 1 })).toBe(false);
    expect(progress.buyFuel({ vehicle: 'drone', ml: 2000, price: 1 })).toBe(false);
    expect(progress.buyFuel({ vehicle: 'tugboat', ml: 2000, price: 6, solved: [{ problem: sum, how: 'alone' }] })).toBe(true);
    const { kroner, memory, vehicles } = progress.store.getState();
    expect(kroner).toBe(START_KRONER - 6);
    expect(memory.solved).toBe(1);
    expect(tank(progress)).toBe(2000);
    expect(vehicles.tugboat!.pricedFor).toBeUndefined();
  });

  it('is kept, and a damaged one is a free tank', () => {
    const storage = memoryStorage();
    const progress = createProgress(storage);
    progress.launchVehicle('tugboat');
    progress.burnFuel('tugboat', 1234);
    expect(tank(createProgress(storage))).toBe(FIRST_TANK - 1234);
    const saved = (fuel: unknown) => {
      const reading = readProgress(JSON.stringify({ app: 'learn-and-play', version: VERSION, progress: { ...newProgress(), vehicles: { tugboat: { parts: [], launched: true, fuel } } } }));
      return reading.ok ? fuelIn(reading.progress.vehicles.tugboat) : null;
    };
    expect(saved({ ml: -1 })).toBe(FIRST_TANK);
    expect(saved('full')).toBe(FIRST_TANK);
    expect(saved({ ml: TANK * 9 })).toBe(TANK);
    expect(saved(undefined)).toBe(FIRST_TANK);
  });
});

it('remembers a place that is found, once', () => {
  const storage = memoryStorage();
  const progress = createProgress(storage);
  expect(progress.find('lighthouse')).toBe(true);
  expect(progress.find('lighthouse')).toBe(false);
  expect(createProgress(storage).store.getState().found).toEqual(['lighthouse']);
});

it('sells paint for a launched vehicle, and puts it on again for free', () => {
  const storage = memoryStorage();
  const progress = createProgress(storage);
  const red = { vehicle: 'tugboat', paint: 'red', price: 5 };
  progress.buyPart({ vehicle: 'tugboat', part: 'hull', price: 0 });
  expect(progress.buyPaint(red)).toBe(false);
  progress.launchVehicle('tugboat');
  expect(progress.buyPaint({ ...red, price: START_KRONER + 1 })).toBe(false);
  expect(progress.buyPaint(red)).toBe(true);
  expect(progress.buyPaint(red)).toBe(false);
  progress.wearPaint('tugboat', 'green');
  const { tugboat } = progress.store.getState().vehicles;
  expect(tugboat).toMatchObject({ parts: ['hull'], launched: true, paints: ['red'], paint: 'red' });
  expect(createProgress(storage).store.getState().vehicles.tugboat).toEqual(tugboat);
  progress.wearPaint('tugboat', null);
  expect(createProgress(storage).store.getState().vehicles.tugboat!.paint).toBeUndefined();
  progress.wearPaint('tugboat', 'red');
  expect(progress.store.getState().kroner).toBe(START_KRONER - 5);
  expect(progress.store.getState().vehicles.tugboat!.paint).toBe('red');
});

it('keeps the prices the player has seen, also after a purchase and a reload', () => {
  const storage = memoryStorage();
  const progress = createProgress(storage);
  const mast = { part: 'mast', price: 12, made: { kind: 'sum', part: 8, fitting: 4 } } as const;
  progress.keepOffers('tugboat', [mast]);
  const before = progress.store.getState();
  progress.keepOffers('tugboat', [mast]);
  expect(progress.store.getState()).toBe(before);
  progress.keepOffers('tugboat', [{ part: 'hull', price: 5, made: { kind: 'whole' } }]);
  progress.buyPart({ vehicle: 'tugboat', part: 'hull', price: 5 });
  progress.launchVehicle('tugboat');
  const { offers, parts } = createProgress(storage).store.getState().vehicles.tugboat!;
  expect(parts).toEqual(['hull']);
  expect(offers).toEqual({ mast: { price: 12, made: mast.made }, hull: { price: 5, made: { kind: 'whole' } } });
});

it('leaves out a saved price that does not add up, and nothing else', () => {
  const read = (offers: unknown) => {
    const reading = readProgress(JSON.stringify({ app: 'learn-and-play', version: VERSION, progress: { ...newProgress(), vehicles: { tugboat: { parts: ['hull'], launched: false, offers } } } }));
    return reading.ok && reading.whole ? reading.progress.vehicles.tugboat : null;
  };
  const right = {
    a: { price: 9, made: { kind: 'whole' } }, b: { price: 24, made: { kind: 'several', count: 4, each: 6 } },
    c: { price: 30, made: { kind: 'less', full: 80, off: 50 } }, d: { price: 9, made: { kind: 'sum', part: 5, fitting: 4 } },
  };
  const wrong = {
    e: { price: 25, made: { kind: 'several', count: 4, each: 6 } }, f: { price: -1, made: { kind: 'whole' } }, g: { price: 9 }, h: 'x',
    i: { price: 9, made: { kind: 'other' } }, j: { price: 0, made: { kind: 'whole' } }, k: { price: 9, made: { kind: 'less', full: 9 } },
  };
  expect(read({ ...right, ...wrong })).toEqual({ parts: ['hull'], launched: false, offers: right });
  expect(read(undefined)).toEqual({ parts: ['hull'], launched: false });
  expect(read(['x'])).toEqual({ parts: ['hull'], launched: false });
});

describe('saving', () => {
  it('comes back as it was', () => {
    const storage = memoryStorage();
    const before = played(storage).store.getState();
    expect(createProgress(storage).store.getState()).toEqual(before);
    expect(storage.saved.has(DAMAGED_KEY)).toBe(false);
  });

  it('works when storage is missing, blocked or full', () => {
    const blocked = new Proxy({} as SaveStorage, {
      get() {
        throw new DOMException('blocked', 'SecurityError');
      },
    });
    const full = { ...memoryStorage(), setItem: () => { throw new DOMException('full', 'QuotaExceededError'); } };
    for (const storage of [null, blocked, full]) expect(played(storage).store.getState().kroner).toBe(START_KRONER + 4);
  });

  it.each([['not JSON', '{"kroner": 5'], ['another app', '{"a":1}']])(
    'starts again but keeps a copy when the save is %s', (_, text) => {
      const storage = memoryStorage({ [SAVE_KEY]: text });
      expect(createProgress(storage).store.getState()).toEqual(newProgress());
      expect(storage.saved.get(DAMAGED_KEY)).toBe(text);
    },
  );

  it('never writes over a save from a newer version', () => {
    const newer = JSON.stringify({ app: 'learn-and-play', version: VERSION + 1, progress: { kroner: 900 } });
    const storage = memoryStorage({ [SAVE_KEY]: newer });
    expect(played(storage).store.getState().kroner).toBe(START_KRONER + 4);
    expect([...storage.saved]).toEqual([[SAVE_KEY, newer]]);
  });

  it('stops writing when another tab has a newer version', () => {
    const storage = memoryStorage();
    const progress = played(storage);
    const newer = JSON.stringify({ app: 'learn-and-play', version: VERSION + 1, progress: {} });
    storage.setItem(SAVE_KEY, newer);
    progress.follow(newer);
    progress.solveTask([{ problem: sum, how: 'alone' }]);
    expect(storage.getItem(SAVE_KEY)).toBe(newer);
    expect(progress.store.getState().kroner).toBe(START_KRONER + 4 + worthOf('plus20'));
  });

  it('keeps everything that is not damaged', () => {
    const whole = played().store.getState();
    const text = writeProgress({
      ...whole,
      levels: { rover: 3, bridge: -1 },
      switches: 'yes' as never,
      memory: { ...whole.memory, solved: Number.NaN, facts: { ...whole.memory.facts, '2x3': { strength: 99, last: 1 } }, opened: ['plus100', 'gone' as never] },
    });
    const storage = memoryStorage({ [SAVE_KEY]: text });
    const after = createProgress(storage).store.getState();
    expect(after).toMatchObject({ kroner: whole.kroner, vehicles: whole.vehicles, levels: { rover: 3 }, switches: {}, sound: false });
    expect(after.memory).toEqual({ ...whole.memory, opened: [...emptyMemory().opened, 'plus100'] });
    expect(storage.saved.get(DAMAGED_KEY)).toBe(text);
  });

  it('runs every migration in order', () => {
    const text = JSON.stringify({ app: 'learn-and-play', version: 1, progress: { money: 5 } });
    const reading = readProgress(text, 3, { 1: (old) => ({ coins: old.money }), 2: (old) => ({ kroner: old.coins }) });
    expect(reading).toMatchObject({ ok: true, whole: true, progress: { kroner: 5 } });
  });

  it('removes the old games once, and nothing else', () => {
    const old = { 'shop:muted': '1', 'soundLabyrinth:game': '{}', 'ordfiske:muted': '0', 'kortkrig-tally': '3', other: 'kept' };
    const storage = memoryStorage(old);
    createProgress(storage);
    expect([...storage.saved.keys()]).toEqual(['other', SAVE_KEY]);
    storage.setItem('shop:muted', '1');
    createProgress(storage);
    expect(storage.saved.has('shop:muted')).toBe(true);
  });

  it('takes over what another tab saved', () => {
    const storage = memoryStorage();
    const [here, there] = [createProgress(storage), createProgress(storage)];
    there.solveTask([{ problem: sum, how: 'alone' }]);
    here.follow(storage.getItem(SAVE_KEY));
    here.solveTask([{ problem: sum, how: 'alone' }]);
    expect(here.store.getState().kroner).toBe(START_KRONER + 2 * worthOf('plus20'));
    here.follow('broken');
    here.follow(null);
    expect(here.store.getState().kroner).toBe(START_KRONER + 2 * worthOf('plus20'));
  });

  it('adds to what another tab saved, also when this page was asleep and never heard of it', () => {
    const storage = memoryStorage();
    const [here, there] = [createProgress(storage), createProgress(storage)];
    there.solveTask([{ problem: sum, how: 'alone' }]);
    there.reachLevel('rover', 4);
    there.buyPart({ vehicle: 'tugboat', part: 'hull', price: 6 });
    here.reachLevel('rover', 3);
    here.solveTask([{ problem: sum, how: 'alone' }]);
    const { kroner, levels, vehicles } = createProgress(storage).store.getState();
    expect({ kroner, levels, parts: vehicles.tugboat?.parts }).toEqual({ kroner: START_KRONER + 2 * worthOf('plus20') - 6, levels: { rover: 4 }, parts: ['hull'] });
    // And nothing is bought twice.
    expect(here.buyPart({ vehicle: 'tugboat', part: 'hull', price: 6 })).toBe(false);
  });

  it('keeps what was earned after the storage became full', () => {
    const storage = memoryStorage();
    const progress = createProgress(storage);
    const { setItem } = storage;
    storage.setItem = () => { throw new DOMException('full', 'QuotaExceededError'); };
    progress.solveTask([{ problem: sum, how: 'alone' }]);
    progress.spend(60);
    progress.solveTask([{ problem: sum, how: 'alone' }]);
    expect(progress.store.getState().kroner).toBe(START_KRONER + 2 * worthOf('plus20'));
    storage.setItem = setItem;
    progress.spend(60);
    expect(createProgress(storage).store.getState().kroner).toBe(START_KRONER + 2 * worthOf('plus20'));
  });
});

it('fills in everything that a save does not have', () => {
  const empty = readProgress(JSON.stringify({ app: 'learn-and-play', version: VERSION, progress: {} }));
  expect(empty).toEqual({ ok: true, whole: true, progress: { ...newProgress(), kroner: 0 } });
});

describe('a save from an earlier version', () => {
  const text = JSON.stringify(wellUsed);
  const old = wellUsed.progress;

  it('opens with everything it had', () => {
    const storage = memoryStorage({ [SAVE_KEY]: text });
    const progress = createProgress(storage);
    const now = progress.store.getState();
    for (const field of ['kroner', 'vehicles', 'levels', 'switches', 'found', 'sound', 'language'] as const) expect(now[field], field).toEqual(old[field]);
    expect(now.memory).toMatchObject({ solved: old.memory.solved, facts: old.memory.facts, tasks: 0, back: [], recent: {}, rushed: 0 });
    expect(now.days).toEqual({});
    expect(storage.saved.has(DAMAGED_KEY)).toBe(false);
    // And it is saved and read again the same.
    progress.setSound(now.sound);
    expect(createProgress(storage).store.getState()).toEqual(now);
  });

  it('keeps open what was open', () => {
    // With games for numbers only, as when it was saved. The next test has games for the other strands.
    const installed = new Set(SKILLS.filter(({ strand }) => strand === 'number').map(({ id }) => id));
    const progress = createProgress(memoryStorage({ [SAVE_KEY]: text }), { installed });
    const { memory } = progress.store.getState();
    const open = (ids: readonly string[]) => ids.filter((id) => (old.switches as Record<string, boolean>)[id] !== false);
    expect(openSkills(memory, progress.course())).toEqual(expect.arrayContaining(open(old.memory.opened)));
    expect(resting(memory, progress.course()).size).toBe(0);
  });

  it('lets what is too early rest once there are games for the other strands, and loses nothing', () => {
    const progress = createProgress(memoryStorage({ [SAVE_KEY]: text }), { installed: new Set(SKILL_IDS) });
    const { memory } = progress.store.getState();
    const rests = resting(memory, progress.course());
    expect(rests.get('table3')).toBe('early');
    expect(rests.has('plus100')).toBe(false);
    expect(memory.opened).toEqual(expect.arrayContaining(old.memory.opened));
    progress.solveTask([{ problem: sum, how: 'alone' }]);
    expect(progress.store.getState().memory.opened).toEqual(expect.arrayContaining(old.memory.opened));
  });
});

describe('the days', () => {
  const on = (date: string, storage: SaveStorage | null = null) => createProgress(storage, { today: () => date });

  it('counts a task once, under its hardest topic, with how it ended', () => {
    const progress = on('2027-01-31');
    progress.solveTask([{ problem: product, how: 'alone' }, { problem: sum, how: 'helped' }]);
    progress.solveTask([{ problem: sum, how: 'clicked' }]);
    progress.solveTask([{ problem: sum, how: 'clicked' }]);
    progress.spend(61);
    progress.spend(9);
    for (const seconds of [0, -5, 0.5, NaN]) progress.spend(seconds);
    const day = progress.store.getState().days['2027-01-31'];
    expect(day!.seconds).toBe(70);
    expect(countOf(day, 'tables', 'alone')).toBe(1);
    expect(countOf(day, 'to20', 'helped')).toBe(0);
    expect(countOf(day, 'to20', 'clicked')).toBe(2);
    expect(countOf(undefined, 'to20', 'clicked')).toBe(0);
  });

  it('counts a bill too', () => {
    const progress = on('2027-01-31');
    progress.buyPart({ vehicle: 'tugboat', part: 'hull', price: 2, solved: [{ problem: sum, how: 'helped' }] });
    progress.buyPart({ vehicle: 'tugboat', part: 'mast', price: 2 });
    expect(progress.store.getState().days['2027-01-31']!.tasks).toEqual({ to20: [0, 1, 0, 0] });
  });

  it('keeps the latest days, and is small', () => {
    const storage = memoryStorage();
    for (let i = 0; i < MOST_DAYS + 20; i += 1) {
      const progress = on(dateOf(new Date(2027, 0, 1 + i)), storage);
      progress.spend(3000);
      for (const problem of [sum, product, problemOf('plus', 47, 8), problemOf('divide', 56, 7)]) progress.solveTask([{ problem, how: 'alone' }]);
    }
    const { days } = createProgress(storage).store.getState();
    expect(Object.keys(days)).toHaveLength(MOST_DAYS);
    expect(Object.keys(days)[0]).toBe('2027-01-21');
    expect(JSON.stringify(days).length).toBeLessThan(10_000);
  });

  it('writes the time over nothing that was saved or deleted meanwhile', () => {
    const storage = memoryStorage();
    const here = on('2027-01-31', storage);
    const there = on('2027-01-31', storage);
    there.solveTask([{ problem: sum, how: 'alone' }]);
    here.spend(60);
    const { kroner, days } = createProgress(storage).store.getState();
    expect(kroner).toBe(START_KRONER + worthOf('plus20'));
    expect(days['2027-01-31']).toMatchObject({ seconds: 60, tasks: { to20: [1, 0, 0, 0] } });
    storage.removeItem(SAVE_KEY);
    here.spend(60);
    expect(storage.saved.has(SAVE_KEY)).toBe(false);
  });

  it('uses the date of the device, not of Greenwich', () => {
    expect(dateOf(new Date(2027, 0, 5, 0, 10))).toBe('2027-01-05');
    expect(dateOf(new Date(2027, 11, 31, 23, 50))).toBe('2027-12-31');
  });

  it('leaves out a damaged day, and nothing else', () => {
    const good = { seconds: 5, tasks: { to20: [1, 0, 0, 0] } };
    const days = { '2027-01-02': good, '2027-01-01': { ...good, tasks: { to20: [1, 0, 0, 0], gone: [1, 0, 0, 0], tables: [1, -1] } }, yesterday: good, '2027-01-03': { seconds: -1, tasks: {} } };
    const reading = readProgress(JSON.stringify({ app: 'learn-and-play', version: VERSION, progress: { ...newProgress(), days } }));
    expect(reading).toMatchObject({ ok: true, whole: false });
    expect(reading.ok && reading.progress.days).toEqual({ '2027-01-01': good, '2027-01-02': good });
  });
});

it('reads what comes back and what rests, and leaves out what makes no sense', () => {
  const memory = {
    ...emptyMemory(), solved: 9, tasks: 9,
    back: [{ skill: 'plus20', fact: '7+8', task: 4 }, { skill: 'plus20', fact: 'gone', task: 4 }, { skill: 'gone', fact: '7+8', task: 4 }, { skill: 'plus20', fact: '2+3', task: 99 }, 'x'],
    recent: { plus20: { answers: '1101', until: 900 }, minus20: { answers: 'yes', until: 0 } },
    rushed: 400,
  };
  const reading = readProgress(JSON.stringify({ app: 'learn-and-play', version: VERSION, progress: { ...newProgress(), memory } }));
  expect(reading.ok && reading.progress.memory).toMatchObject({
    back: [{ skill: 'plus20', fact: '7+8', task: 4 }, { skill: 'plus20', fact: '2+3', task: 9 }],
    recent: { plus20: { answers: '1101', until: 39 } },
    rushed: 10,
  });
  expect(reading).toMatchObject({ ok: true, whole: false });
});

it('practises nothing that no game has', () => {
  // There is a game for every skill, so this pretends that some are gone.
  const first = openSkills(emptyMemory(), { installed: new Set(SKILL_IDS), switches: {} });
  const installed = new Set(first.slice(1));
  const progress = createProgress(null, { installed });
  const open = openSkills(progress.store.getState().memory, progress.course());
  expect(open.length).toBeGreaterThan(0);
  for (const id of open) expect(installed.has(id), id).toBe(true);
});

describe('moving to another device', () => {
  it('imports what was exported', () => {
    const from = played();
    const to = createProgress(memoryStorage());
    expect(to.importFile(from.exportFile())).toEqual({ ok: true });
    expect(to.store.getState()).toEqual(from.store.getState());
  });

  it('keeps the language of this device, and follows the device until one is chosen', () => {
    const from = played();
    from.setLanguage('nb');
    const to = createProgress(memoryStorage());
    expect(to.store.getState().language).toBeNull();
    to.setLanguage('en');
    to.importFile(from.exportFile());
    expect(to.store.getState()).toMatchObject({ kroner: from.store.getState().kroner, language: 'en' });
  });

  it.each([[undefined, null], ['en', 'en'], ['de', null]])('reads a save with the language %s', (language, read) => {
    const text = JSON.stringify({ app: 'learn-and-play', version: 1, progress: { kroner: 5, language } });
    expect(readProgress(text)).toMatchObject({ ok: true, whole: true, progress: { kroner: 5, language: read } });
  });

  it.each([
    ['damaged', 'hello'],
    ['not-ours', '[]'],
    ['damaged', JSON.stringify({ app: 'learn-and-play', version: 1, progress: { kroner: -5 } })],
    ['too-new', JSON.stringify({ app: 'learn-and-play', version: 99, progress: {} })],
  ])('refuses a file that is %s, and changes nothing', (reason, text) => {
    const progress = played();
    const before = progress.store.getState();
    expect(progress.importFile(text)).toEqual({ ok: false, reason });
    expect(progress.store.getState()).toBe(before);
  });
});

describe('an adult', () => {
  it('can turn skills on and off, and let the order decide again', () => {
    const progress = createProgress(null);
    progress.switchSkills(['table7', 'table8'], true);
    expect(progress.chooseProblems(['table7'], 1, 1)[0]!.skill).toBe('table7');
    progress.switchSkills(['table7'], null);
    expect(progress.store.getState().switches).toEqual({ table8: true });
  });
});
