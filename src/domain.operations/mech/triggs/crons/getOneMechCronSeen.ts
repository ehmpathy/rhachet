import type { IsoTimeStamp } from 'iso-time';

import { getAllMechUnitsInstalled } from '@src/domain.operations/mech/triggs/units/getAllMechUnitsInstalled';

import { asMechCronTicksAround } from './asMechCronTicksAround';

/**
 * .what = a schedule as a readout tells of it: its last tick and its next, and the timer that wakes it here;
 *   null for an address that is no cron
 * .why = with no timer, no tick wakes a skill. so a next one is told of only beside what will meet it
 */
export const getOneMechCronSeen = (
  input: { address: string; now: IsoTimeStamp },
  context: { tree: { tree8: string } },
): {
  ticks: { last: IsoTimeStamp; next: IsoTimeStamp };

  /** its unit's file; null where none is installed */
  timer: string | null;
  texts: string[];
} | null => {
  const ticks = asMechCronTicksAround(input);
  if (!ticks) return null;
  const timer =
    getAllMechUnitsInstalled(context.tree).find(
      (unit) => unit.trigg === input.address,
    )?.file ?? null;
  return {
    ticks,
    timer,
    texts:
      timer === null
        ? ['no timer of it is installed here · rhx init installs it']
        : [`last tick = ${ticks.last}`, `next tick = ${ticks.next}`],
  };
};
