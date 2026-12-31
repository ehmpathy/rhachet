import { toMilliseconds } from 'iso-time';

import type { MechOverhead } from '@src/domain.objects/mech/MechInvocationRecord';
import { asQuantCount } from '@src/infra/quant/asQuantCount';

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

/**
 * .what = the cost of two programs that worked on one record: their cpu together, and the larger one's ram
 */
export const asMechOverheadSum = (input: {
  a: MechOverhead | null;
  b: MechOverhead;
}): MechOverhead => {
  const { a, b } = input;
  if (!a) return b;
  const ms = toMilliseconds(a.time.cpu) + toMilliseconds(b.time.cpu);
  const ram = Math.max(
    asQuantCount({ quant: a.iron.ram.size.max }),
    asQuantCount({ quant: b.iron.ram.size.max }),
  );
  return {
    time: { cpu: `PT${Math.round(ms * 10) / 10_000}S` as const },
    iron: { ram: { size: { max: `B ${ram}` } } },
  };
};
