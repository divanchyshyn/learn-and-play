/** What a clock face carries, as plain data, for the drawing on the quay and for the one on the plate. */
export interface Face {
  /** The hands, as minutes on the dial. Left out: that hand is not drawn. */
  hour?: number;
  minute?: number;
  /** The wedge that the short hand is in: from this hour to the next. */
  sector?: number;
  /** A part of the face that is shaded, from minute to minute round the dial. */
  shade?: readonly [from: number, to: number];
  /** An hour figure that is lit. */
  lit?: number;
  /** Which minutes are written around the rim. */
  rim?: readonly number[];
  /** 13 to 24 inside the figures, as on station clocks. */
  inner?: boolean;
}

/** Radians from twelve, clockwise. */
export const angleOfMinute = (minute: number): number => (minute / 60) * Math.PI * 2;
export const angleOfHour = (dial: number): number => (dial / 720) * Math.PI * 2;

/** A place `far` out from the middle at an angle from twelve. y goes down, as on paper. */
export const at = (angle: number, far: number): [x: number, y: number] => [Math.sin(angle) * far, -Math.cos(angle) * far];

/** The figures, as parts of the radius. */
export const FIGURES = { hours: 0.7, inner: 0.47, rim: 0.88, rimWide: 1.17 } as const;
export const QUARTERS: readonly number[] = [0, 15, 30, 45];
export const FIVES: readonly number[] = Array.from({ length: 12 }, (_, i) => i * 5);
