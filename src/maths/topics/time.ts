import { practised } from '../skill';
import type { Skill } from '../skill';

/** Telling the time, for `clock`. Whoever builds the game may change the facts, and nothing else. */
export const TIME: readonly Skill[] = [
  practised({ id: 'hours', topic: 'time', strand: 'pattern', stage: 1, name: { nb: 'Hele timer', en: 'Whole hours' }, after: [] }, [
    '12', '3', '6', '9', '1', '2', '4', '5', '7', '8', '10', '11', 'later', 'earlier', 'two-later',
  ]),
  practised({ id: 'halfHours', topic: 'time', strand: 'pattern', stage: 1, name: { nb: 'Halv', en: 'Half past' }, after: ['hours'] }, [
    '3', '6', '9', '12', '1', '2', '4', '5', '7', '8', '10', '11',
  ]),
  practised({ id: 'quarterHours', topic: 'time', strand: 'pattern', stage: 2, name: { nb: 'Kvart over og kvart på', en: 'Quarter past and quarter to' }, after: ['halfHours'] }, [
    'past-easy', 'past', 'past-late', 'to-easy', 'to', 'to-late',
  ]),
  practised({ id: 'minutes', topic: 'time', strand: 'pattern', stage: 3, name: { nb: 'Minutter', en: 'Minutes' }, after: ['quarterHours'] }, [
    '5-past', '10-past', '20-past', '10-to', '5-to', '20-to', '5-before-half', '5-after-half', 'digital', 'digital-minute',
  ]),
  practised({ id: 'duration', topic: 'time', strand: 'pattern', stage: 4, name: { nb: 'Hvor lenge til', en: 'How long until' }, after: ['minutes'] }, [
    'hours', 'half-hours', 'within-hour', 'over-hour', 'quarters', 'hours-and-minutes',
  ]),
];
