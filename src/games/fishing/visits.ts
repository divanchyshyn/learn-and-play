/** Who passes, and when. Something comes, it leaves, and the sea is empty for a moment. */
export type Visitor = 'shoal' | 'orca' | 'jellyfish' | 'seal';

/** Seconds into the round. The orca comes after the herring, as it does. */
const ROUND: readonly { who: Visitor; from: number; lasts: number }[] = [
  { who: 'shoal', from: 4, lasts: 15 },
  { who: 'orca', from: 13, lasts: 15 },
  { who: 'jellyfish', from: 38, lasts: 27 },
  { who: 'seal', from: 75, lasts: 14 },
];
export const ROUND_SECONDS = 98;

export interface Visit {
  who: Visitor;
  /** The same as long as the visit lasts, and different the next time. */
  key: string;
  /** From 0 when it comes to 1 when it is gone. */
  share: number;
  /** Every other round it comes from the other side. */
  from: 1 | -1;
}

export function visitsAt(seconds: number): Visit[] {
  const round = Math.floor(seconds / ROUND_SECONDS);
  const now = seconds - round * ROUND_SECONDS;
  return ROUND.filter(({ from, lasts }) => now >= from && now < from + lasts)
    .map(({ who, from, lasts }) => ({ who, key: `${who} ${round}`, share: (now - from) / lasts, from: round % 2 ? 1 : -1 }));
}
