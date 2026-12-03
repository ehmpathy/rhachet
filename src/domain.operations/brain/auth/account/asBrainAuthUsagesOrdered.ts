import type { IsoTimeStamp } from 'iso-time';

import type { BrainAuthUsage } from '@src/domain.objects/BrainAuthUsage';

/**
 * .what = the usages in the order `get` shows them: by where the weekly reset falls in the week
 *   (weekday from monday, then clock time, utc), ties by email; an account with no known week reset last
 * .why = F30 — a point in the week holds still across reads, so the human learns the table once;
 *   a countdown order would reshuffle on every read
 * .note = a row not read now sorts by its stale week, so a dead account keeps its place
 */
export const asBrainAuthUsagesOrdered = (input: {
  usages: BrainAuthUsage[];
}): BrainAuthUsage[] =>
  [...input.usages].sort(
    (one, two) =>
      asWeekPointOrLast({ usage: one }) - asWeekPointOrLast({ usage: two }) ||
      one.email.localeCompare(two.email),
  );

const SECONDS_PER_DAY = 24 * 60 * 60;
const SECONDS_PER_WEEK = 7 * SECONDS_PER_DAY;

/**
 * .what = the seconds from monday 00:00 utc to the usage's weekly reset, or past the week when unknown
 * .why = F30 — `get` orders by the reset's point in the week, so the account whose week turns over
 *   first reads first; an unknown reset sorts last
 */
const asWeekPointOrLast = (input: { usage: BrainAuthUsage }): number => {
  const resetsAt = asWeekResetsAt({ usage: input.usage });
  if (!resetsAt) return SECONDS_PER_WEEK;
  const at = new Date(resetsAt);
  const dayFromMonday = (at.getUTCDay() + 6) % 7;
  return (
    dayFromMonday * SECONDS_PER_DAY +
    at.getUTCHours() * 3600 +
    at.getUTCMinutes() * 60 +
    at.getUTCSeconds()
  );
};

/**
 * .what = the weekly reset of a usage: from this read, else from its stale week
 * .why = case=11 [t0] — an account whose read failed keeps its place in the order by its last week
 */
const asWeekResetsAt = (input: {
  usage: BrainAuthUsage;
}): IsoTimeStamp | null => {
  const weekNow = input.usage.windows.find((window) => window.slug === 'week');
  return weekNow?.resetsAt ?? input.usage.weekStale?.window.resetsAt ?? null;
};
