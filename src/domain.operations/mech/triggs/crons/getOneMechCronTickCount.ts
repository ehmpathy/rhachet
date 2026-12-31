import {
  type IsoDuration,
  type IsoTimeStamp,
  toMilliseconds,
  toMillisecondsSinceEpoch,
} from 'iso-time';

import { asMechCronTick } from './asMechCronTick';

/**
 * .what = how many ticks of a period are after one, up to and with another
 * .why = a record says how many were missed, and not which: the period says that by itself
 */
export const getOneMechCronTickCount = (input: {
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
