import type { MechBoxUse } from '@src/domain.objects/mech/MechInvocationRecord';

/**
 * .what = how full a keeper's box was at one moment; each part that is left out is a calm one's
 * .why = a test of a report says which figures it is about, and no more
 */
export const genSampleMechBoxUse = (
  input: Partial<MechBoxUse> = {},
): MechBoxUse => ({
  node: 'b007.7',
  time: { cpu: 'PT10S' },
  iron: {
    ram: { size: { now: 'MiB 900', max: 'MiB 950', cache: 'MiB 10' } },
  },
  proc: { depth: { now: 'TASK 30', max: 'TASK 30' } },
  slowed: { byBudget: {} },
  ...input,
});
