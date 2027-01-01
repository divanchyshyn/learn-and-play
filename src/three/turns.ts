/**
 * The mirror in the sea and the shadows each cost about as much as the picture itself. Both are drawn in only some of the
 * pictures, and here they agree not to take the same one.
 */
export const turns = {
  /** The sea will draw its mirror in the next picture. */
  mirrorNext: false,
};

/** Says in which pictures the shadows are drawn: every `every` pictures, but one later if the mirror is drawn in that one. */
export class ShadowTurns {
  private since = Infinity;
  private waited = false;

  /** Call it for every picture. */
  next(every: number, mirrorNext: boolean): boolean {
    this.since += 1;
    if (this.since < every) return false;
    // It waits only once: with the sea out of sight nobody says that the mirror is done.
    if (every > 1 && mirrorNext && !this.waited) {
      this.waited = true;
      return false;
    }
    this.waited = false;
    this.since = 0;
    return true;
  }
}
