import type { MechBoxCompiled } from '@src/domain.operations/mech/budget/asMechSlicesOfBudgetsText';
import { getOneCgroupOoms } from '@src/infra/cgroup/getOneCgroupOoms';
import { getOneCgroupText } from '@src/infra/cgroup/getOneCgroupText';
import { getFileContentOrNull } from '@src/infra/filesystem/getFileContentOrNull';
import { getFileStatOrNull } from '@src/infra/filesystem/getFileStatOrNull';

import { join } from 'node:path';
import type { MechKeeperBoxTrace } from './asMechKeeperBreaches';

/**
 * .what = what the kernel alone tells of one keeper's box now; null where its node isn't there
 */
export const getOneMechKeeperBoxCounts = (
  input: { box: Pick<MechBoxCompiled, 'node' | 'sums'> },
  context: { root: string },
): Omit<MechKeeperBoxTrace, 'killsAt'> | null => {
  const { node, sums } = input.box;
  const at = join(context.root, node);
  const stat = getFileStatOrNull({ path: at });
  if (!stat?.isDirectory()) return null;
  const ooms = getOneCgroupOoms({ node: at });
  const metOwnOf = (one: string): number =>
    getOneCgroupOoms({ node: join(context.root, one) })?.met.own ?? 0;

  // `max` is no count: it has no limit
  const countOf = (file: string): number | null => {
    const text = getOneCgroupText({ node: at, file }).trim();
    return /^\d+$/.test(text) ? Number(text) : null;
  };
  return {
    boot: (
      getFileContentOrNull({ path: '/proc/sys/kernel/random/boot_id' }) ?? ''
    ).trim(),
    node: stat.ino,
    ram: ooms && {
      killed: ooms.killed,
      met: {
        ...ooms.met,
        role: metOwnOf(sums.role),
        repo: metOwnOf(sums.repo),
      },
    },
    ramMost: countOf('memory.max'),
    tasks: { peak: countOf('pids.peak'), most: countOf('pids.max') },
  };
};
