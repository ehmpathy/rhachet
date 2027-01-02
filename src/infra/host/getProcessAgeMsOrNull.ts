import { getOneProcStartTicks } from '@src/infra/proc/getOneProcStartTicks';

import { getHostUptimeMsOrNull } from './getHostUptimeMsOrNull';

/** linux counts a process's start in hundredths of a second, on each cpu that node runs on */
const MS_PER_TICK = 10;

/**
 * .what = how long a process has been alive, in ms; null where it is gone, or the box has no `/proc`
 * .why = a pid is used again once its process ends, so a pid alone doesn't say that it is still the same one
 */
export const getProcessAgeMsOrNull = (input: {
  pid: number;
}): number | null => {
  const uptimeMs = getHostUptimeMsOrNull();
  const ticks = getOneProcStartTicks({ pid: input.pid });
  if (uptimeMs === null || ticks === null) return null;
  return uptimeMs - ticks * MS_PER_TICK;
};
