import { type IsoDuration, toMilliseconds } from 'iso-time';

import { asIsoDurationOfMs } from './asIsoDurationOfMs';

/**
 * .what = two durations → the two of them in one
 * .why = a tally adds spans up while it reads them, so no figure of it is a bare count of ms
 */
export const asIsoDurationAdded = (input: {
  of: IsoDuration;
  and: IsoDuration;
}): IsoDuration =>
  asIsoDurationOfMs({
    ms: toMilliseconds(input.of) + toMilliseconds(input.and),
  });
