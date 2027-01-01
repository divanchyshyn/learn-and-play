import type { Reason, Weather } from './rules';

const nb = {
  /** What the day is like, before the question. */
  weather: { storm: 'Storm i dag.', fog: 'Tåke i dag.', snow: 'Snø i dag.', dark: 'Strømbrudd i dag.' } satisfies Record<Weather, string>,
  choose: 'Hvor vil du jobbe?',
  /** When there is no choice. */
  only: (place: string): string => `Bare ${place} har jobb nå.`,
  job: (now: number, all: number): string => `Jobb ${now} av ${all}`,
  tasks: (done: number, all: number): string => `${done} av ${all} oppgaver er gjort`,
  closed: 'Stengt',
  closedNow: 'Stengt nå',
  why: {
    storm: 'Her blåser det for mye.',
    fog: 'Her er tåka så tett at ingen ser noe.',
    snow: 'Her må snøen måkes først.',
    dark: 'Strømmen er borte. Her er alt mørkt.',
    dentist: 'Den som jobber her, er hos tannlegen.',
    cold: 'Den som jobber her, er forkjølet og hviler seg hjemme.',
    upkeep: 'Maskinene får ny olje i dag.',
    paint: 'Her er det nymalt. Malingen må tørke.',
    lunch: 'Her har de matpause.',
    done: 'Her har du jobbet i dette skiftet.',
  } satisfies Record<Reason, string>,

  jobDone: 'Jobben er gjort',
  later: 'Vi tar resten senere',
  toHarbour: 'Til havna',

  shiftDone: 'Skiftet er ferdig. Alt er åpent.',
  allOpen: 'Alt er åpent.',
  fuel: (amount: string, name: string, vehicle: string): string => `Du får ${amount} ${name.toLowerCase()} til ${vehicle.toLowerCase()}.`,
  kroner: (kroner: number): string => `Du får ${kroner} kr.`,
  waits: 'Lønna kommer når litt mer er gjort.',
  newShift: 'Nytt skift',
};

const en: typeof nb = {
  weather: { storm: 'A storm today.', fog: 'Fog today.', snow: 'Snow today.', dark: 'A power cut today.' },
  choose: 'Where do you want to work?',
  only: (place) => `Only ${place} has a job now.`,
  job: (now, all) => `Job ${now} of ${all}`,
  tasks: (done, all) => `${done} of ${all} tasks are done`,
  closed: 'Closed',
  closedNow: 'Closed now',
  why: {
    storm: 'It is too windy here.',
    fog: 'The fog here is so thick that nobody can see anything.',
    snow: 'The snow has to be cleared here first.',
    dark: 'The power is out. Everything is dark here.',
    dentist: 'The one who works here is at the dentist.',
    cold: 'The one who works here has a cold and is resting at home.',
    upkeep: 'The machines are getting new oil today.',
    paint: 'It has just been painted here. The paint has to dry.',
    lunch: 'They are having a lunch break here.',
    done: 'You have worked here in this shift.',
  },

  jobDone: 'The job is done',
  later: 'We take the rest later',
  toHarbour: 'To the harbour',

  shiftDone: 'The shift is done. Everything is open.',
  allOpen: 'Everything is open.',
  fuel: (amount, name, vehicle) => `You get ${amount} of ${name.toLowerCase()} for ${vehicle.toLowerCase()}.`,
  kroner: (kroner) => `You get ${kroner} kr.`,
  waits: 'The pay comes when a little more is done.',
  newShift: 'New shift',
};

export const WORDS = { nb, en };
