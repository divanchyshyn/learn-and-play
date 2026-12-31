/** Measures the frame rate and decides one thing from it: how sharp to draw. */

const WINDOW_MS = 1000;
/** A longer gap than this is a pause, such as a hidden page, not a slow frame. */
const PAUSE_MS = 500;
/** The first seconds go to preparing shaders and say nothing about the scene. */
const WARM_UP_WINDOWS = 2;
/** The world should move at 30 pictures a second or more. Above this, a sharp picture is worth more than a faster one. */
const COMFORTABLE = 33;
/** So many slow windows in a row, so that one hiccup changes nothing. */
const SLOW_WINDOWS = 2;

export const SHARPNESS = [1, 0.85, 0.7, 0.55] as const;

export class FrameMeter {
  private last: number | null = null;
  private start = 0;
  private frames = 0;
  private windows = 0;
  private slow = 0;

  /** Call it for every frame. True when the picture should be drawn one step less sharp. */
  push(now: number): boolean {
    const paused = this.last === null || now - this.last > PAUSE_MS;
    this.last = now;
    if (paused) {
      this.start = now;
      this.frames = 0;
      return false;
    }
    this.frames += 1;
    const length = now - this.start;
    if (length < WINDOW_MS) return false;

    const rate = (this.frames * 1000) / length;
    this.start = now;
    this.frames = 0;
    this.windows += 1;
    if (this.windows <= WARM_UP_WINDOWS) return false;
    this.slow = rate < COMFORTABLE ? this.slow + 1 : 0;
    if (this.slow < SLOW_WINDOWS) return false;
    this.slow = 0;
    return true;
  }
}

/** Device pixels per CSS pixel. It is never more than `cap`, because no one sees the difference. */
export function pixelRatio(devicePixelRatio: number, sharpness: number, cap = 1.75): number {
  return Math.min(Math.max(1, devicePixelRatio), cap) * sharpness;
}
