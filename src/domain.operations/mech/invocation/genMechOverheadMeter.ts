import type { MechOverhead } from '@src/domain.objects/mech/MechInvocationRecord';

/**
 * .what = what this process used since it was last asked, for the record it is about to write
 * .why = the watch puts its own cost on record, a settler's too (F339). one settler may write more than one
 *   record, and each has the part that it cost
 *
 * .note = the first has the start of the program in it: that is most of what a settler costs
 */
export const genMechOverheadMeter = (): (() => MechOverhead) => {
  let toldUs = 0;
  return () => {
    const { userCPUTime, systemCPUTime, maxRSS } = process.resourceUsage();
    const usedUs = userCPUTime + systemCPUTime;
    const tenths = Math.max(0, Math.round((usedUs - toldUs) / 100));
    toldUs = usedUs;
    return {
      time: { cpu: `PT${tenths / 10_000}S` as const },
      iron: { ram: { size: { max: `B ${maxRSS * 1024}` } } },
    };
  };
};
