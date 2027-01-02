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
