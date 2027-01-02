import { useEffect, useState } from 'react';
import { HIGH, Plate, WIDE } from '../../teach';
import type { OwnLesson } from '../TaskPanel';
import { SHOW_SECONDS } from '../tries';
import { ClockFace } from './ClockFace';
import { FIVES, QUARTERS } from './face';
import type { Face } from './face';
import { partsOf } from './rules';
import type { Language } from '../../language';
import type { SetTask, Task } from './rules';
import { figuresSpoken, hourOf, inFigures, lengthShort, lengthSpoken } from './time';
import styles from './Play.module.css';

/** Times along a line with jumps between them. Null is written as a question mark. */
export interface Timeline {
  times: readonly (number | null)[];
  jumps: readonly (number | null)[];
}
/** One moment of a picture. As data, so that a test can prove that the help does not hold the answer. */
export interface Moment {
  face?: Face;
  line: string;
  timeline?: Timeline;
}
export interface Pictures {
  help: Moment & { says: string };
  show: { moments: readonly Moment[]; says: string };
}

const nb = {
  from: (hour: number, by: number) => `Begynn på ${hour}, og gå ${Math.abs(by) === 1 ? 'en time' : 'to timer'} ${by > 0 ? 'fram' : 'tilbake'}.`,
  hourHand: 'Den korte viser timen.',
  halfway: (next: number) => `Halv er halvveis til ${next}.`,
  quarter: 'Et kvarter er 15 minutter.',
  fives: 'Tell fem og fem rundt skiva.',
  marks: 'Hver strek er ett minutt.',
  turnsOver: 'Etter 12 begynner viserne på nytt.',
  longAt: (minute: number) => (minute % 5 === 0 ? `Den lange viseren på ${minute / 5 || 12}.` : `Den lange viseren på ${minute} minutter.`),
  shortAt: (hour: number, minute: number) => (minute === 0 ? `Den korte på ${hour}.` : `Den korte ${minute === 30 ? 'midt ' : ''}mellom ${hour} og ${(hour % 12) + 1}.`),
  overTwelve: (hour: number) => `${hour} − 12 = ${hour - 12}`,
  overTwelveSaid: (hour: number) => `${hour} minus 12 er ${hour - 12}.`,
  hopFrom: (time: string) => `Hopp fra ${time}.`,
  addJumps: 'Legg sammen hoppene.',
  addJumpsSaid: 'Hopp fra nå til ferga går, og legg sammen hoppene.',
  there: (time: string) => `Framme ${time}.`,
  inAll: (length: string) => `Det er ${length} til.`,
};
const en: typeof nb = {
  from: (hour, by) => `Start at ${hour}, and go ${Math.abs(by) === 1 ? 'one hour' : 'two hours'} ${by > 0 ? 'on' : 'back'}.`,
  hourHand: 'The short hand shows the hour.',
  halfway: (next) => `Half past is half way to ${next}.`,
  quarter: 'A quarter of an hour is 15 minutes.',
  fives: 'Count round the face in fives.',
  marks: 'Each mark is one minute.',
  turnsOver: 'After 12 the hands start over.',
  longAt: (minute) => (minute % 5 === 0 ? `The long hand at ${minute / 5 || 12}.` : `The long hand at ${minute} minutes.`),
  shortAt: (hour, minute) => (minute === 0 ? `The short hand at ${hour}.` : `The short hand ${minute === 30 ? 'half way ' : ''}between ${hour} and ${(hour % 12) + 1}.`),
  overTwelve: (hour) => `${hour} − 12 = ${hour - 12}`,
  overTwelveSaid: (hour) => `${hour} minus 12 is ${hour - 12}.`,
  hopFrom: (time) => `Jump from ${time}.`,
  addJumps: 'Add up the jumps.',
  addJumpsSaid: 'Jump from now until the ferry leaves, and add up the jumps.',
  there: (time) => `There at ${time}.`,
  inAll: (length) => `It is ${length} until then.`,
};
export const LESSON_WORDS = { nb, en };

/** What the face of the clock on the quay shows as help. The player's own hands stay on it. */
export function helpFace(task: SetTask): Face {
  const { target } = task;
  const [hour, minute] = [hourOf(target), target % 60];
  if (task.kind === 'digital') return { rim: FIVES, inner: true };
  if (task.kind === 'arrives') return { rim: FIVES };
  if (task.moved) return { lit: task.moved.from };
  if (minute === 0) return {};
  if (minute === 30) return { shade: [30, 60], lit: (hour % 12) + 1 };
  return { sector: hour, rim: minute % 15 === 0 ? QUARTERS : FIVES };
}

function setPictures(task: SetTask & { kind: 'words' | 'digital' }, t: typeof nb): Pictures {
  const { target } = task;
  const [hour, minute] = [hourOf(target), target % 60];
  const face = helpFace(task);
  const moved = task.kind === 'words' ? task.moved : undefined;
  if (moved) {
    // Where to start is shown, and the going is left to the player.
    const start: Moment = { face: { ...face, hour: moved.from * 60, minute: 0 }, line: t.from(moved.from, moved.by) };
    const end: Moment = { face: { hour: target, minute }, line: t.shortAt(hour, minute) };
    return { help: { ...start, says: start.line }, show: { moments: [start, end], says: `${start.line} ${end.line}` } };
  }
  const help: Moment =
    task.kind === 'digital' ? { face, line: task.step === 1 ? t.marks : t.turnsOver }
    : minute === 0 ? { face: { minute: 0 }, line: t.hourHand }
    : minute === 30 ? { face, line: t.halfway((hour % 12) + 1) }
    : { face, line: minute % 15 === 0 ? t.quarter : t.fives };
  const over = task.kind === 'digital' && Math.floor(task.at / 60) > 12 ? Math.floor(task.at / 60) : null;
  const moments: Moment[] = [
    ...(over === null ? [] : [{ face: { inner: true, rim: face.rim ?? [] }, line: t.overTwelve(over) }]),
    { face: { ...face, minute }, line: t.longAt(minute) },
    { face: { ...face, minute, hour: target }, line: t.shortAt(hour, minute) },
  ];
  const says = [...(over === null ? [] : [t.overTwelveSaid(over)]), t.longAt(minute), t.shortAt(hour, minute)].join(' ');
  return { help: { ...help, says: help.line }, show: { moments, says } };
}

function crossingPictures(task: Extract<Task, { kind: 'arrives' | 'until' }>, t: typeof nb, language: Language): Pictures {
  const { from, lasts } = task;
  const parts = partsOf(from, lasts);
  const times = [from];
  for (const part of parts) times.push(times.at(-1)! + part);
  const full: Timeline = { times, jumps: parts };
  const until = task.kind === 'until';
  // The help leaves the last step: where the last jump lands, or how long it is, and the sum.
  const help: Moment = until
    ? { timeline: { times, jumps: parts.map((part, i) => (i === parts.length - 1 ? null : part)) }, line: t.addJumps }
    : { timeline: { times: times.map((time, i) => (i === parts.length ? null : time)), jumps: parts }, line: t.hopFrom(inFigures(from)) };
  const end = until ? t.inAll(lengthShort(lasts, language)) : t.there(inFigures(from + lasts));
  const moments: Moment[] = parts.map((_, i) => ({
    timeline: { times: times.slice(0, i + 2), jumps: parts.slice(0, i + 1) },
    line: parts.slice(0, i + 1).map((part) => lengthShort(part, language)).join(' + '),
  }));
  moments.push({ timeline: full, line: end });
  const said = parts.map((part) => lengthSpoken(part, language)).join(', ');
  return {
    help: { ...help, says: until ? t.addJumpsSaid : t.hopFrom(figuresSpoken(from, language)) },
    show: { moments, says: `${said}. ${until ? t.inAll(lengthSpoken(lasts, language)) : t.there(figuresSpoken(from + lasts, language))}` },
  };
}

/** The pictures of a task. */
export function picturesOf(task: Task, language: Language): Pictures {
  const t = LESSON_WORDS[language];
  switch (task.kind) {
    case 'words':
    case 'digital':
      return setPictures(task, t);
    default:
      return crossingPictures(task, t, language);
  }
}

function Jumps({ timeline: { times, jumps }, steps, language }: { timeline: Timeline; steps: number; language: Language }) {
  // Room for all the jumps from the first moment, so that nothing moves as they come.
  const apart = (WIDE - 44) / Math.max(1, steps);
  const x = (i: number) => 22 + i * apart;
  const size = steps > 5 ? 12 : 14;
  return (
    <>
      <path className={styles.axis} d={`M${x(0)} 68H${x(steps)}`} />
      {jumps.map((part, i) => (
        <g key={i}>
          <path className={styles.hop} d={`M${x(i)} 64C${x(i)} 18 ${x(i + 1)} 18 ${x(i + 1)} 64`} />
          <text className={styles.hopText} x={(x(i) + x(i + 1)) / 2} y="46" fontSize={size} textAnchor="middle">{part === null ? '?' : `+${lengthShort(part, language)}`}</text>
        </g>
      ))}
      {times.map((time, i) => (
        <g key={i}>
          <path className={styles.axis} d={`M${x(i)} 63v10`} />
          <text className={styles.timeText} x={x(i)} y="90" fontSize={size} textAnchor="middle">{time === null ? '?' : inFigures(time)}</text>
        </g>
      ))}
    </>
  );
}
function Drawn({ moment, steps, language }: { moment: Moment; steps: number; language: Language }) {
  return moment.timeline
    ? <Jumps timeline={moment.timeline} steps={steps} language={language} />
    : <g transform={`translate(${WIDE / 2} ${HIGH / 2})`}><ClockFace face={{ ...moment.face!, rim: [] }} radius={49} /></g>;
}

function Show({ moments, says, language }: { moments: readonly Moment[]; says: string; language: Language }) {
  const [step, setStep] = useState(0);
  useEffect(() => {
    if (step >= moments.length - 1) return;
    const timer = setTimeout(() => setStep(step + 1), (SHOW_SECONDS * 1000) / moments.length);
    return () => clearTimeout(timer);
  }, [step, moments.length]);
  const moment = moments[Math.min(step, moments.length - 1)]!;
  const steps = moments.at(-1)!.timeline?.jumps.length ?? 0;
  return <Plate says={says} line={moment.line}><Drawn moment={moment} steps={steps} language={language} /></Plate>;
}

export function lessonFor(task: Task, language: Language): OwnLesson {
  const { help, show } = picturesOf(task, language);
  return {
    help: { says: help.says, picture: <Plate key="help" says={help.says} line={help.line}><Drawn moment={help} steps={help.timeline?.jumps.length ?? 0} language={language} /></Plate> },
    show: { says: show.says, picture: <Show key="show" moments={show.moments} says={show.says} language={language} /> },
  };
}
