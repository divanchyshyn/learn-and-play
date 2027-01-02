import { englishNumber, norwegianNumber } from '../../maths';
import type { Language } from '../../language';
import { ofDay, onDial, ROUND } from './rules';

/** Times and lengths of time, as they are written and as people say them. Pure. */

/** 1 to 12: the hour that the short hand is at, or has last been at. */
export const hourOf = (dial: number): number => Math.floor(onDial(dial) / 60) || 12;
const after = (hour: number): number => (hour % 12) + 1;

type Telling = (minute: number, hour: number, next: number, hourWord: (hour: number) => string, count: (n: number) => string) => string;

/** *Halv fire* is half past three: Norwegian counts towards the next hour from twenty past. */
const NB: Telling = (minute, hour, next, h, n) => {
  if (minute === 0) return h(hour);
  if (minute < 15) return `${n(minute)} over ${h(hour)}`;
  if (minute === 15) return `kvart over ${h(hour)}`;
  if (minute < 30) return `${n(30 - minute)} på halv ${h(next)}`;
  if (minute === 30) return `halv ${h(next)}`;
  if (minute < 45) return `${n(minute - 30)} over halv ${h(next)}`;
  if (minute === 45) return `kvart på ${h(next)}`;
  return `${n(60 - minute)} på ${h(next)}`;
};

const EN: Telling = (minute, hour, next, h, n) => {
  if (minute === 0) return `${h(hour)} o'clock`;
  if (minute === 15) return `a quarter past ${h(hour)}`;
  if (minute === 30) return `half past ${h(hour)}`;
  if (minute === 45) return `a quarter to ${h(next)}`;
  return minute < 30 ? `${n(minute)} past ${h(hour)}` : `${n(60 - minute)} to ${h(next)}`;
};

const NUMBER: Readonly<Record<Language, (n: number) => string>> = { nb: norwegianNumber, en: englishNumber };
const TELLING: Readonly<Record<Language, Telling>> = { nb: NB, en: EN };

/** A five-minute time in words: `halv 4`, `twenty to 6`. With `spoken` the hour is a word too, for the voice. */
export function inWords(dial: number, language: Language, spoken = false): string {
  const at = onDial(dial);
  const hour = hourOf(at);
  return TELLING[language](at % 60, hour, after(hour), spoken ? NUMBER[language] : String, NUMBER[language]);
}

const two = (n: number): string => String(n).padStart(2, '0');
/** `17:25`, from minutes since midnight. */
export const inFigures = (time: number): string => `${two(Math.floor(ofDay(time) / 60))}:${two(ofDay(time) % 60)}`;

/** A time in figures as it is said: `sytten tjuefem`, `fourteen oh five`. */
export function figuresSpoken(time: number, language: Language): string {
  const [hour, minute] = [Math.floor(ofDay(time) / 60), ofDay(time) % 60];
  const say = NUMBER[language];
  const nought = language === 'nb' ? 'null' : 'oh';
  const rest = minute === 0 ? (language === 'nb' ? 'null null' : 'hundred') : minute < 10 ? `${nought} ${say(minute)}` : say(minute);
  return `${say(hour)} ${rest}`;
}

/** A length of time, short: `1 t 35 min`, `1 h 35 min`. */
export function lengthShort(lasts: number, language: Language): string {
  const [hours, minutes] = [Math.floor(lasts / 60), lasts % 60];
  const parts = [];
  if (hours > 0) parts.push(`${hours} ${language === 'nb' ? 't' : 'h'}`);
  if (minutes > 0 || hours === 0) parts.push(`${minutes} min`);
  return parts.join(' ');
}

/** The same in words: `en time og trettifem minutter`. */
export function lengthSpoken(lasts: number, language: Language): string {
  const [hours, minutes] = [Math.floor(lasts / 60), lasts % 60];
  const say = NUMBER[language];
  const nb = language === 'nb';
  const parts = [];
  if (hours > 0) parts.push(hours === 1 ? (nb ? 'en time' : 'one hour') : `${say(hours)} ${nb ? 'timer' : 'hours'}`);
  if (minutes > 0 || hours === 0) parts.push(minutes === 1 ? (nb ? 'ett minutt' : 'one minute') : `${say(minutes)} ${nb ? 'minutter' : 'minutes'}`);
  return parts.join(nb ? ' og ' : ' and ');
}

/** Where the hands stand, for those who cannot see them. As a look at the dial, not as a time that has been read. */
export function handsSaid(time: number, language: Language): string {
  const dial = onDial(time) % ROUND;
  const [minute, hour] = [dial % 60, hourOf(dial)];
  const nb = language === 'nb';
  const short = minute === 0
    ? (nb ? `på ${hour}` : `at ${hour}`)
    : (nb ? `mellom ${hour} og ${after(hour)}` : `between ${hour} and ${after(hour)}`);
  const figure = Math.floor(minute / 5) || 12;
  const past = minute % 5;
  const long = past === 0
    ? (nb ? `på ${figure}` : `at ${figure}`)
    : nb ? `${past} ${past === 1 ? 'strek' : 'streker'} etter ${figure}` : `${past} ${past === 1 ? 'mark' : 'marks'} after ${figure}`;
  return nb ? `Den korte viseren står ${short}. Den lange står ${long}.` : `The short hand is ${short}. The long hand is ${long}.`;
}
