import { getDuration, type IsoTimeStamp, toMilliseconds } from 'iso-time';

/**
 * .what = how long ago a login began, in milliseconds
 * .why = the prompt names the age of the code it re-renders, and the staleness checks weigh the
 *        same age; one cast keeps them in step
 */
export const asAwsSsoLoginAgeMs = (input: {
  startedAt: IsoTimeStamp;
  until: IsoTimeStamp;
}): number =>
  toMilliseconds(
    getDuration({
      of: { range: { since: input.startedAt, until: input.until } },
    }),
  );
