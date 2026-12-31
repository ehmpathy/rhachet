import {
  asIsoTimeStamp,
  type IsoDuration,
  type IsoTimeStamp,
  toMilliseconds,
  toMillisecondsSinceEpoch,
} from 'iso-time';

/** a monday at midnight, utc: each period's ticks are counted from it, so a week's is at a week's begin */
const ANCHOR = toMillisecondsSinceEpoch(
  asIsoTimeStamp('1970-01-05T00:00:00.000Z'),
);

/**
 * .what = the last tick of a period at or before a time
 * .why = a tick is a fact of the period alone, in each worktree and on each box. so a wake that comes late, or
 *   twice, knows which one it is for
 */
export const asMechCronTick = (input: {
  period: IsoDuration;
  at: IsoTimeStamp;
}): IsoTimeStamp => {
  const step = toMilliseconds(input.period);
  const since = toMillisecondsSinceEpoch(input.at) - ANCHOR;
  return asIsoTimeStamp(new Date(ANCHOR + Math.floor(since / step) * step));
};

/**
 * .what = how many ticks of a period are after one, up to and with another
 * .why = a record says how many were missed, and not which: the period says that by itself
 */
export const getMechCronTicksBetween = (input: {
  period: IsoDuration;
  after: IsoTimeStamp;
  until: IsoTimeStamp;
}): number => {
  const { period, after, until } = input;
  const [from, to] = Array.from([after, until], (at) =>
    toMillisecondsSinceEpoch(asMechCronTick({ period, at })),
  );
  return Math.max(0, ((to ?? 0) - (from ?? 0)) / toMilliseconds(period));
};
