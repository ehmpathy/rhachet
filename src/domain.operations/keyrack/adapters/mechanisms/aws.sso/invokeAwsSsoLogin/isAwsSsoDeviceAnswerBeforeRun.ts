import type { IsoTimeStamp } from 'iso-time';

/**
 * .what = decide whether the last answer aws gave about a code came before this run began
 * .why = a run that ends on such an answer would say "not yet approved" with no news: the sponsor
 *        may have approved since. the run must ask once itself before it says so
 *
 * .note = `askedAt` is null until the first ask: then there is no answer at all, old or new
 */
export const isAwsSsoDeviceAnswerBeforeRun = (input: {
  askedAt: IsoTimeStamp | null;
  since: IsoTimeStamp;
}): boolean => {
  if (input.askedAt === null) return false;
  return Date.parse(input.askedAt) < Date.parse(input.since);
};
