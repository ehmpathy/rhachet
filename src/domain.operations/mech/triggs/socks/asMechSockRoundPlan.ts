import type { IsoTimeStamp } from 'iso-time';
import { toMillisecondsSinceEpoch } from 'iso-time';

/**
 * .what = a pair of trigg and recipient that a round could start, as its plan sees it
 */
export interface MechSockPairDue {
  /** each width it would take a place in, by name */
  widths: string[];

  /** `room`: each event it has for this round found none before */
  waitsFor: 'room' | 'naught';

  /** when the oldest of those events was set */
  since: IsoTimeStamp;
}

/**
 * .what = how many more may start at each width, by its name; null where there is no limit, as where it is absent
 * .note = under 0 where more were started than there was room for. so one of those that gives its place back frees none
 */
export type MechRoomFree = Record<string, number | null>;

/**
 * .what = the pairs of a round, and the room there is → which start, and at which width each other one waits
 * .why = a place that frees is enough for one. were every pair that waits started for it, all but one would find
 *   none, and each of those is a start of bun for naught (F311)
 *
 * .note = one with an event that is new always starts: its gate alone says whether there is room, and has a
 *   record written where there is none
 * .note = `free` is what is left. whoever finds that one it started took no place gives it back, and plans the rest
 */
export const asMechSockRoundPlan = <TPair extends MechSockPairDue>(input: {
  pairs: TPair[];
  free: MechRoomFree;
}): {
  start: TPair[];
  wait: { pair: TPair; short: string }[];
  free: MechRoomFree;
} => {
  const free = { ...input.free };
  const start: TPair[] = [];
  const wait: { pair: TPair; short: string }[] = [];
  const begin = (pair: TPair): void => {
    start.push(pair);
    for (const width of pair.widths) {
      const left = free[width];
      if (typeof left === 'number') free[width] = left - 1;
    }
  };
  for (const pair of input.pairs) if (pair.waitsFor === 'naught') begin(pair);
  const waiters = input.pairs
    .filter(({ waitsFor }) => waitsFor === 'room')
    .sort(
      (a, b) =>
        toMillisecondsSinceEpoch(a.since) - toMillisecondsSinceEpoch(b.since),
    );
  for (const pair of waiters) {
    const short = pair.widths.find((width) => (free[width] ?? 1) <= 0);
    if (short !== undefined) {
      wait.push({ pair, short });
      continue;
    }
    begin(pair);
  }
  return { start, wait, free };
};
