import type { MechOverhead } from '@src/domain.objects/mech/MechInvocationRecord';
import { asPathWithoutMechRefuse } from '@src/domain.operations/mech/invocation/asPathWithoutMechRefuse';
import { genMechOverheadMeter } from '@src/domain.operations/mech/invocation/genMechOverheadMeter';
import {
  genMechTreeDir,
  type MechTreeDir,
} from '@src/domain.operations/mech/invocation/genMechTreeDir';
import { getOneCgroupDelegated } from '@src/infra/cgroup/getOneCgroupDelegated';

/**
 * .what = where the boxes of one worktree are, and by what they are asked of
 */
export interface ContextMechKeeper {
  tree: MechTreeDir;

  /** this person's own root in the kernel's tree, which the nodes of the flat file are below */
  root: string;

  /** the `PATH` that systemctl is found on, with no stand-in of ours in front */
  path: string;

  /** what this process used since it was last asked, for the record it is about to write */
  getOverhead: () => MechOverhead;
}

/**
 * .what = that context for a worktree; null on a box that can have no box of a keeper's: one with no runtime
 *   dir, or with no part of the kernel's tree that is this person's
 */
export const genContextMechKeeper = (input: {
  gitroot: string;
  getOverhead?: () => MechOverhead;
}): ContextMechKeeper | null => {
  const tree = genMechTreeDir(input);
  const { root } = getOneCgroupDelegated({ pid: process.pid });
  if (!tree || root === null) return null;
  return {
    tree,
    root,
    path: asPathWithoutMechRefuse({ path: process.env['PATH'] ?? '' }),
    getOverhead: input.getOverhead ?? genMechOverheadMeter(),
  };
};
