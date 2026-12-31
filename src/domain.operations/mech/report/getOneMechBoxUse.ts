import type { MechBoxUse } from '@src/domain.objects/mech/MechInvocationRecord';
import { getOneCgroupUsage } from '@src/infra/cgroup/getOneCgroupUsage';

/**
 * .what = how full a keeper's box is now, in the shape that a record has it; null where its node isn't there
 */
export const getOneMechBoxUse = (input: {
  node: string;
}): MechBoxUse | null => {
  const usage = getOneCgroupUsage(input);
  if (!usage) return null;
  return {
    node: usage.slug,
    time: { cpu: usage.cpu },
    iron: { ram: { size: usage.ram } },
    proc: { depth: usage.tasks },
    slowed: {
      byBudget: usage.throttled ? { 'iron.cpu.rate': usage.throttled } : {},
    },
  };
};
