import { getAllMechSlicesCompiled } from '@src/domain.operations/mech/budget/getAllMechSlicesCompiled';

import { genMechSlice } from './genMechSlice';

/**
 * .what = each of these slices of a worktree's sums, up and with the limits that the flat file has
 * .why = the kernel keeps what a gate writes in a plain node, but systemd keeps a slice, and would put its own
 *   figures back. so where a role has a keeper, a gate that finds a sum not as it is to be asks for this (F196)
 *
 * .note = a name that the file has no sum by is passed over: an edit was made since it was asked for
 * .note = one at a time, and the one above first, since systemd starts that by itself, with no limits
 */
export const setMechSumSlices = async (
  input: { gitroot: string; slices: string[] },
  context: { path: string },
): Promise<void> => {
  const { gitroot, slices } = input;
  const { sums } = getAllMechSlicesCompiled({ gitroot });
  for (const { owner, slice, limits } of sums
    .filter((one) => slices.includes(one.slice))
    .sort((a, b) => a.node.length - b.node.length))
    await genMechSlice(
      {
        gitroot,
        slice,
        words:
          owner === '*'
            ? 'rhachet: all that the mechs of one worktree run'
            : `rhachet: all that the mechs of ${owner} run`,
        limits,
      },
      context,
    );
};
