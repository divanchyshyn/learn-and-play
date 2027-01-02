import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from 'react';
import type { How } from '../maths';
import { play } from '../ui';

/**
 * `asking`: the first try. `helping`: a miss has been shown, the help is there and the next try is open. `showing`: the last
 * try missed, and the game does it itself. `done`: the player did it.
 */
export type Phase = 'asking' | 'helping' | 'showing' | 'done';

/** What has happened in one task. */
export interface Course {
  /** Tries the task has in all. */
  tries: number;
  missed: number;
  /** Misses that came quicker than the task can be read. */
  clicks: number;
  right: boolean;
}

export const startCourse = (tries = 2): Course => ({ tries, missed: 0, clicks: 0, right: false });

export const isOver = ({ tries, missed, right }: Course): boolean => right || missed >= tries;

export const phaseOf = (course: Course): Phase => (course.right ? 'done' : isOver(course) ? 'showing' : course.missed > 0 ? 'helping' : 'asking');

/** The course after an answer. A quick right answer is simply right. After the end nothing changes any more. */
export function afterAnswer(course: Course, right: boolean, seconds: number, reading: number): Course {
  if (isOver(course)) return course;
  if (right) return { ...course, right };
  return { ...course, missed: course.missed + 1, clicks: course.clicks + (seconds < reading ? 1 : 0) };
}

/** How it ends if nothing more is answered. Null when nothing has been answered yet: then there is nothing to tell. */
export function howItEnds({ missed, clicks, right }: Course): How | null {
  if (right) return missed === 0 ? 'alone' : 'helped';
  if (missed === 0) return null;
  return clicks === missed ? 'clicked' : 'shown';
}

/** Counts seconds only while it runs: not while the page is hidden, and not while the controls are closed. */
export class Clock {
  private passed = 0;
  private since: number | null = null;

  run(now: number): void {
    this.since ??= now;
  }
  stop(now: number): void {
    this.passed = this.seconds(now);
    this.since = null;
  }
  reset(): void {
    this.passed = 0;
    this.since = null;
  }
  seconds(now: number): number {
    return this.passed + (this.since === null ? 0 : (now - this.since) / 1000);
  }
}

/** The game takes about this long to show how it is done, in the picture and in the scene. */
export const SHOW_SECONDS = 5;
/** So long after the last miss the player can go on, so that a press meant for something else does not skip it. */
export const GO_ON_AFTER = 2;

interface Options {
  /** Seconds it takes to read the question, or the help, and answer. A wrong answer that is quicker is a click. */
  reading: number;
  /** Tries for each task. */
  tries?: number;
  /** False while the question cannot be seen or answered yet, such as when something drives into place. */
  ready?: boolean;
  /** Called exactly once for each task that got an answer: when its end is seen, or when the player leaves before that. */
  tell: (how: How) => void;
}

export interface Tries {
  phase: Phase;
  /** The only thing that opens the controls: `disabled={!tries.open}`. */
  open: boolean;
  /** An answer has been given, and the scene is still showing what it does. */
  busy: boolean;
  missed: number;
  /** Tries that are left. */
  left: number;
  /** How the task ended, when it has. */
  how: How | null;
  /** True when the player can go on to the next task. */
  over: boolean;
  /**
   * An answer. `seconds` is how long the scene takes to show what it does: only then does the phase change and the host
   * hear of it. Nothing happens when the controls are closed, so two quick presses are one answer.
   */
  answer: (right: boolean, seconds?: number) => void;
  /**
   * On to the next task. `move` sets it up and gives true, or gives false when there is none, as when `nextTask()` says that
   * the host takes over. It is not called before the task is over, nor twice for one task.
   */
  goOn: (move: () => boolean) => void;
}

/** Keeps the course of one task after another: its tries, clicks, phase and end. See "Two tries" in `docs/ARCHITECTURE.md`. */
export function useTries({ reading, tries = 2, ready = true, tell }: Options): Tries {
  // What is shown. `lands` is the seconds until an answer has been shown, or 0. What is true right now is in `live`, because two presses can come before React draws again.
  const [shown, setShown] = useState({ task: 0, course: startCourse(tries), lands: 0, over: false });
  const live = useRef({ course: startCourse(tries), busy: false, over: false, told: false, moved: false });
  const clock = useRef(new Clock());

  const { course, lands, task, over } = shown;
  const busy = lands > 0;
  const phase = phaseOf(course);
  const open = ready && !busy && !isOver(course);

  const end = (how: How | null) => {
    if (live.current.told || how === null) return;
    live.current.told = true;
    tell(how);
  };

  /** The scene has shown what the answer does. */
  const land = () => {
    const at = live.current;
    at.busy = false;
    at.over = at.course.right;
    setShown((before) => ({ ...before, course: at.course, lands: 0, over: at.over }));
    play(at.course.right ? 'solved' : 'missed');
    // At once, not when the player goes on, so that nothing is lost if the page is closed while it is being shown.
    if (isOver(at.course)) end(howItEnds(at.course));
  };

  const answer = (right: boolean, seconds = 0) => {
    const at = live.current;
    if (!ready || at.busy || isOver(at.course)) return;
    at.course = afterAnswer(at.course, right, clock.current.seconds(performance.now()), reading);
    clock.current.reset();
    if (seconds <= 0) {
      land();
      return;
    }
    at.busy = true;
    setShown((before) => ({ ...before, lands: seconds }));
  };

  const goOn = (move: () => boolean) => {
    const at = live.current;
    if (!at.over || at.moved) return;
    at.moved = true;
    if (!move()) return;
    clock.current.reset();
    live.current = { course: startCourse(tries), busy: false, over: false, told: false, moved: false };
    setShown({ task: task + 1, course: live.current.course, lands: 0, over: false });
  };

  const landed = useEffectEvent(land);
  useEffect(() => {
    if (lands <= 0) return;
    const timer = setTimeout(() => landed(), lands * 1000);
    return () => clearTimeout(timer);
  }, [lands]);

  // Time counts from when the question, or the help, can be seen and answered.
  useEffect(() => {
    if (!open) return;
    const counting = clock.current;
    const follow = () => (document.hidden ? counting.stop(performance.now()) : counting.run(performance.now()));
    follow();
    document.addEventListener('visibilitychange', follow);
    return () => {
      document.removeEventListener('visibilitychange', follow);
      counting.stop(performance.now());
    };
  }, [open, task, course.missed]);

  // The showing ends when the player says so, never by itself. A screen that changes on its own hurries those who read slowly,
  // and the voice may still be speaking. Nothing waits for it: the task has been told already.
  useEffect(() => {
    if (phase !== 'showing') return;
    const timer = setTimeout(() => {
      live.current.over = true;
      setShown((before) => ({ ...before, over: true }));
    }, GO_ON_AFTER * 1000);
    return () => clearTimeout(timer);
  }, [phase, task]);

  // The player leaves in the middle: what has been answered counts, also an answer that the scene has not shown yet.
  const leave = useEffectEvent(() => end(howItEnds(live.current.course)));
  // Before the harbour is shown, which looks at once whether the job is over.
  useLayoutEffect(() => () => leave(), []);
  // A page that is closed or loaded again is never unmounted, and one that is put away may be closed without a word. What the
  // player has done counts then too. After a miss there is one more try when the player comes back, so it ends only with the page.
  const putAway = useEffectEvent(() => document.hidden && live.current.course.right && leave());
  useEffect(() => {
    const look = () => putAway();
    const close = (event: PageTransitionEvent) => !event.persisted && leave();
    document.addEventListener('visibilitychange', look);
    window.addEventListener('pagehide', close);
    return () => {
      document.removeEventListener('visibilitychange', look);
      window.removeEventListener('pagehide', close);
    };
  }, []);

  return { phase, open, busy, missed: course.missed, left: course.tries - course.missed, how: isOver(course) ? howItEnds(course) : null, over, answer, goOn };
}
