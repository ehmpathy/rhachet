import { type IsoDuration, toMilliseconds } from 'iso-time';

import { asIsoQuantOfCount } from '@src/infra/quant/asIsoQuantOfCount';
import type { IsoQuant } from '@src/infra/quant/IsoQuant';

/**
 * .what = an invocation's cpu over its wall: how many cores it had busy, as a mean
 * .why = its record has the two, never a third that they already say
 */
export const asCoreOfCpuOverWall = (time: {
  cpu: IsoDuration | null;
  wall: IsoDuration | null;
}): IsoQuant<'CORE'> | null => {
  if (time.cpu === null || time.wall === null) return null;
  const wall = toMilliseconds(time.wall);
  if (wall <= 0) return null;
  return asIsoQuantOfCount({
    count: toMilliseconds(time.cpu) / wall,
    family: 'CORE',
  });
};
