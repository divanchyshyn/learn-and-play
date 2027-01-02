import { describe, expect, it } from 'vitest';
import { createRng, STRANDS } from '../maths';
import type { How, Rng, Strand } from '../maths';
import { activeShift, countTask, endJob, isDue, isOpen, isOver, masteredIn, newShifts, OTHER_REASONS, readShifts, refresh, setLength, startShift, WEATHERS } from './rules';
import type { Reason, Shift, Shifts, Weather, Workplace } from './rules';

const isWeather = (reason: Reason): reason is Weather => (WEATHERS as readonly Reason[]).includes(reason);
const DAY = '2027-01-15';

const place = (slug: string, strand: Strand, closedBy: readonly Weather[], alike?: string): Workplace => ({ slug, strand, closedBy, ready: true, ...(alike && { alike }) });
/** Six games with numbers, as there are first, and eleven, as there will be. */
const SIX: readonly Workplace[] = [
  place('catapult', 'number', ['storm', 'fog'], 'sums'), place('bridge', 'number', ['storm', 'snow'], 'sums'), place('fishing', 'number', ['storm', 'fog'], 'sums'),
  place('rover', 'number', ['snow', 'dark']), place('vault', 'number', ['dark']), place('snakes', 'number', ['storm', 'snow']),
];
const ELEVEN: readonly Workplace[] = [
  ...SIX,
  place('sonar', 'space', ['storm', 'snow']), place('plates', 'space', ['dark']), place('stack', 'space', ['storm', 'dark']),
  place('signals', 'pattern', ['storm', 'fog']), place('clock', 'pattern', ['fog', 'snow']),
];
const ALIKE = ['catapult', 'bridge', 'fishing'];

/** How somebody chooses between the open places. */
type Chooser = (open: readonly string[], rng: Rng) => string;
const CHOOSERS: Readonly<Record<string, Chooser>> = {
  'at random': (open, rng) => rng.pick(open),
  'always the first': (open) => open[0]!,
  'always the last': (open) => open.at(-1)!,
  'the same ones whenever they are open': (open) => [...open].sort()[0]!,
  'numbers whenever they are open': (open) => open.find((slug) => SIX.some((one) => one.slug === slug)) ?? open[0]!,
};

/** Does the job that is open, with every task ending in the same way. */
function work(shifts: Shifts, slug: string, how: How = 'alone'): Shifts {
  let now = shifts;
  while (!isOver(activeShift(now)!)) now = countTask(now, slug, [how]);
  return now;
}

interface Seen { shift: Shift; open: readonly (readonly string[])[]; chosen: readonly string[]; weather: Weather }

/** So many shifts in a row, from an empty memory. */
function shiftsOf(places: readonly Workplace[], count: number, choose: Chooser, jobs = 3): Seen[] {
  const rng = createRng(`chooses ${jobs}`);
  let shifts = setLength(newShifts(), { jobs });
  return Array.from({ length: count }, () => {
    shifts = startShift(shifts, places, DAY);
    const [open, chosen]: [(readonly string[])[], string[]] = [[], []];
    const { weather } = shifts.now!;
    while (activeShift(shifts)) {
      const { job } = activeShift(shifts)!;
      expect(Object.keys(job.closed).sort()).toEqual(places.map(({ slug }) => slug).filter((slug) => !job.open.includes(slug)).sort());
      const fits = ([slug, reason]: [string, Reason]): boolean => (reason === 'done' ? chosen.includes(slug)
        : isWeather(reason) ? reason === weather
          : OTHER_REASONS.includes(reason) && !places.find((one) => one.slug === slug)!.closedBy.includes(weather));
      expect(Object.entries(job.closed).filter((entry) => !fits(entry))).toEqual([]);
      expect(Object.values(job.closed).filter((reason) => reason !== 'done' && !isWeather(reason)).length).toBeLessThanOrEqual(2);
      open.push(job.open);
      chosen.push(choose(job.open, rng));
      shifts = endJob(work(shifts, chosen.at(-1)!), places);
      expect(shifts.now!.weather).toBe(weather);
    }
    return { shift: shifts.now!, open, chosen, weather };
  });
}

describe.each(Object.entries(CHOOSERS))('a thousand shifts for one who chooses %s', (_, choose) => {
  it.each([['six games', SIX], ['eleven games', ELEVEN]] as const)('has two open places in every job, with %s', (__, places) => {
    const all = shiftsOf(places, 1000, choose);
    all.forEach(({ open, chosen, weather }, i) => {
      expect(open.map(({ length }) => length)).toEqual([2, 2, 2]);
      expect(new Set(chosen).size).toBe(3);
      expect(new Set(open.flat().filter((slug) => ALIKE.includes(slug))).size).toBeLessThanOrEqual(1);
      if (i > 0) expect(weather).not.toBe(all[i - 1]!.weather);
    });
  });

  it('gives every game and every strand its share, with eleven games', () => {
    const all = shiftsOf(ELEVEN, 1000, choose);
    const strandOf = (slug: string): Strand => ELEVEN.find((one) => one.slug === slug)!.strand;
    all.forEach(({ open, chosen }, i) => {
      // Nothing is offered twice, and nothing that was played in the same job of the last shift when there is another.
      expect(new Set(open.flat()).size).toBe(6);
      if (i > 0) expect(open[0]).not.toContain(all[i - 1]!.chosen[0]);
      expect(strandOf(chosen[0]!)).toBe('number');
      expect(strandOf(chosen[1]!)).not.toBe('number');
      if (i > 0) expect(new Set([...chosen, ...all[i - 1]!.chosen].map(strandOf)).size).toBe(STRANDS.length);
    });
    const jobs = all.flatMap(({ chosen }) => chosen);
    const share = (...slugs: string[]): number => jobs.filter((slug) => slugs.includes(slug)).length / jobs.length;
    console.log(ELEVEN.map(({ slug }) => `${slug} ${Math.round(share(slug) * 100)} %`).join(', '));
    for (const { slug } of ELEVEN) expect(share(slug), slug).toBeLessThanOrEqual(0.25);
    expect(share(...ALIKE)).toBeLessThanOrEqual(1 / 3);
    // Every place is offered often, also one that is never chosen.
    const offered = all.flatMap(({ open }) => open.flat());
    for (const { slug } of ELEVEN) expect(offered.filter((one) => one === slug).length, slug).toBeGreaterThan(1000 * (ALIKE.includes(slug) ? 0.05 : 0.2));
  });
});

it('has mostly the weather as the reason, and every weather comes', () => {
  const reasons = (places: readonly Workplace[]) => {
    const all = shiftsOf(places, 1000, CHOOSERS['at random']!);
    console.log(WEATHERS.map((weather) => `${weather} ${all.filter((one) => one.weather === weather).length}`).join(', '));
    for (const weather of WEATHERS) expect(all.filter((one) => one.weather === weather).length, weather).toBeGreaterThan(80);
    return all;
  };
  reasons(SIX);
  reasons(ELEVEN);
  let shifts = newShifts();
  let [weather, other] = [0, 0];
  for (let i = 0; i < 1000; i += 1) {
    shifts = startShift({ ...shifts, weather: shifts.now?.weather ?? null }, ELEVEN, DAY);
    for (const reason of Object.values(shifts.now!.job!.closed)) if (isWeather(reason)) weather += 1; else other += 1;
  }
  console.log(`a job closes ${(weather / 1000).toFixed(1)} places for the weather, and ${(other / 1000).toFixed(1)} for other reasons`);
  expect(weather).toBeGreaterThan(other);
});

describe('with little to practise', () => {
  const only = (...slugs: string[]) => ELEVEN.map((one) => ({ ...one, ready: slugs.includes(one.slug) }));

  it.each([
    ['one game with numbers', only('vault', 'sonar', 'plates', 'clock')],
    ['only games with numbers', only('vault', 'rover', 'catapult', 'bridge')],
    ['no numbers', only('sonar', 'signals', 'clock')],
    ['two that are alike', only('catapult', 'bridge')],
    ['one game', only('clock')],
    ['nothing at all', only()],
  ])('is never stuck: %s', (_, places) => {
    for (const { open } of shiftsOf(places, 200, CHOOSERS['at random']!)) {
      expect(open).toHaveLength(3);
      for (const job of open) {
        expect(job.length).toBeGreaterThanOrEqual(1);
        // What the player has nothing to practise in is not offered while there is something else.
        const left = places.filter(({ ready }) => ready).map(({ slug }) => slug);
        if (job.some((slug) => left.includes(slug))) for (const slug of job) expect(left).toContain(slug);
      }
    }
  });

  it('works with one game, and with games it has never heard of', () => {
    expect(shiftsOf([ELEVEN[0]!], 3, CHOOSERS['at random']!).map(({ chosen }) => chosen)).toEqual(Array.from({ length: 3 }, () => ['catapult', 'catapult', 'catapult']));
    expect(refresh(newShifts(), [], DAY).now).toBeNull();
  });
});

describe('a job', () => {
  const start = () => refresh(newShifts(), ELEVEN, DAY);
  const openIn = (shifts: Shifts): string => activeShift(shifts)!.job.open[0]!;

  it('ends after four tasks, however they went, in one place or both', () => {
    let shifts = start();
    const [one, other] = activeShift(shifts)!.job.open;
    for (const [slug, how] of [[one, 'alone'], [one, 'shown'], [other, 'helped']] as const) shifts = countTask(shifts, slug!, [how]);
    expect(isOver(activeShift(shifts)!)).toBe(false);
    expect(isOpen(shifts, one!)).toBe(true);
    expect(endJob(shifts, ELEVEN)).toBe(shifts);
    shifts = countTask(shifts, other!, ['shown', 'alone']);
    expect(isOver(activeShift(shifts)!)).toBe(true);
    expect(isOpen(shifts, one!)).toBe(false);
    const next = endJob(shifts, ELEVEN);
    expect(next.now!.over).toHaveLength(1);
    expect(next.now!.job!.closed).toMatchObject({ [one!]: 'done', [other!]: 'done' });
    expect(next.now!.job).toMatchObject({ tasks: 0, well: 0, clicks: 0 });
  });

  it('opens the next level when it went well in one game', () => {
    const shifts = start();
    const slug = openIn(shifts);
    const after = (...hows: How[]) => masteredIn(hows.reduce((now, how) => countTask(now, slug, [how]), shifts).now!);
    expect(after('alone', 'helped', 'shown', 'alone')).toBe(slug);
    expect(after('alone', 'shown', 'shown', 'alone')).toBeNull();
    expect(after('alone', 'alone', 'alone')).toBeNull();
    expect(after(...Array.from({ length: 8 }, (): How => 'clicked'))).toBeNull();
  });

  it('counts no clicks, but ends after eight, and pays when what is missing has been done', () => {
    let shifts = start();
    for (let job = 0; job < 3; job += 1) {
      const slug = openIn(shifts);
      for (let i = 0; i < 7; i += 1) shifts = countTask(shifts, slug, ['clicked']);
      expect(isOver(activeShift(shifts)!)).toBe(false);
      shifts = endJob(countTask(shifts, slug, [job === 2 ? 'alone' : 'clicked']), ELEVEN);
    }
    expect(activeShift(shifts)).toBeNull();
    expect(isOpen(shifts, 'vault')).toBe(true);
    expect([shifts.owed, shifts.unpaid, isDue(shifts)]).toEqual([11, 1, 0]);
    // In free play or in the next shift, whichever comes first.
    for (let i = 0; i < 5; i += 1) shifts = countTask(countTask(shifts, 'rover', ['clicked']), 'rover', ['shown']);
    shifts = startShift(shifts, ELEVEN, DAY);
    for (let i = 0; i < 2; i += 1) shifts = endJob(work(shifts, openIn(shifts)), ELEVEN);
    expect(isDue(shifts)).toBe(1);
    shifts = endJob(work(shifts, openIn(shifts)), ELEVEN);
    expect(isDue(shifts)).toBe(2);
  });
});

describe('the days', () => {
  const begun = () => {
    const shifts = refresh(newShifts(), SIX, DAY);
    return countTask(shifts, activeShift(shifts)!.job.open[0]!, ['alone']);
  };
  const finished = () => {
    let shifts = refresh(newShifts(), SIX, DAY);
    while (activeShift(shifts)) shifts = endJob(work(shifts, activeShift(shifts)!.job.open[0]!), SIX);
    return shifts;
  };

  it('goes on where it was, also the day after and in a new window', () => {
    const shifts = begun();
    expect(refresh(shifts, SIX, '2027-03-02')).toBe(shifts);
    expect(readShifts(JSON.parse(JSON.stringify(shifts)))).toEqual(shifts);
    const first = refresh(newShifts(), SIX, DAY);
    expect(refresh(first, SIX, DAY)).toBe(first);
    expect(readShifts(JSON.parse(JSON.stringify(finished())))).toEqual(finished());
  });

  it('makes a new one when an old one was never begun, and the day after one that was finished', () => {
    const shifts = refresh(newShifts(), SIX, DAY);
    expect(refresh(shifts, SIX, '2027-01-16').now!.date).toBe('2027-01-16');
    expect(refresh(finished(), SIX, DAY).now!.job).toBeNull();
    expect(activeShift(refresh(finished(), SIX, '2027-01-16'))).not.toBeNull();
  });

  it('is the same for the same day, and another one the next time', () => {
    expect(refresh(newShifts(), SIX, DAY)).toEqual(refresh(newShifts(), SIX, DAY));
    const jobs = new Set(Array.from({ length: 40 }, (_, i) => startShift({ ...newShifts(), nr: i }, ELEVEN, DAY).now!.job!.open.join()));
    expect(jobs.size).toBeGreaterThan(4);
  });

  it('opens another place when an adult has turned off what was in one', () => {
    const shifts = refresh(newShifts(), ELEVEN, DAY);
    const [gone] = activeShift(shifts)!.job.open;
    const { job } = refresh(shifts, ELEVEN.map((one) => (one.slug === gone ? { ...one, ready: false } : one)), DAY).now!;
    expect(job!.open).toHaveLength(2);
    expect(job!.open).not.toContain(gone);
  });

  it('follows an adult: at once when nothing is done, and otherwise the next time', () => {
    const shifts = refresh(newShifts(), SIX, DAY);
    expect(refresh(setLength(shifts, { jobs: 2, tasks: 6 }), SIX, DAY).now).toMatchObject({ jobs: 2, tasks: 6 });
    const later = setLength(begun(), { jobs: 2, tasks: 6 });
    expect(later.now).toMatchObject({ jobs: 3, tasks: 4 });
    expect(startShift(later, SIX, DAY).now).toMatchObject({ jobs: 2, tasks: 6 });
    const off = setLength(begun(), { jobs: 0 });
    expect(activeShift(off)).toBeNull();
    expect(SIX.every(({ slug }) => isOpen(off, slug))).toBe(true);
    expect(refresh(off, SIX, '2027-01-16')).toBe(off);
    for (const jobs of [2, 4]) for (const { chosen } of shiftsOf(ELEVEN, 50, CHOOSERS['at random']!, jobs)) expect(chosen).toHaveLength(jobs);
  });
});

it('reads a damaged save as a new one, and keeps what is whole', () => {
  const whole = refresh(newShifts(), SIX, DAY);
  for (const broken of [null, 7, 'x', [], {}, { jobs: -1, tasks: 99, now: 3, played: [], before: 4, weather: 'sun' }]) expect(readShifts(broken)).toEqual(newShifts());
  const without = (change: object) => readShifts(JSON.parse(JSON.stringify({ ...whole, nr: 5, now: { ...whole.now, ...change } })));
  for (const change of [{ weather: 'sun' }, { job: {} }, { job: { ...whole.now!.job, open: [] } }, { over: [3] }, { tasks: 0 }, { date: 4 }]) expect(without(change)).toEqual({ ...whole, nr: 5, now: null });
});
