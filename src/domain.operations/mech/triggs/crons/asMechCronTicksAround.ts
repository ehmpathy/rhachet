import { addDuration, type IsoTimeStamp } from 'iso-time';

import { asMechCronPeriod } from './asMechCronPeriod';
import { asMechCronTick } from './asMechCronTick';

/**
 * .what = the last tick of a schedule and its next, by its address and the time alone; null for any other address
 *
 * .note = these are when it is due. whether an invocation met one is on the ledger
 */
export const asMechCronTicksAround = (input: {
  address: string;
  now: IsoTimeStamp;
}): { last: IsoTimeStamp; next: IsoTimeStamp } | null => {
  const [, duration] = /^cron:\/\/(.+)$/.exec(input.address) ?? [];
  if (duration === undefined) return null;
  const { period } = asMechCronPeriod({ duration });
  if (!period) return null;
  const last = asMechCronTick({ period, at: input.now });
  return {
    last,
    next: asMechCronTick({ period, at: addDuration(last, period) }),
  };
};
