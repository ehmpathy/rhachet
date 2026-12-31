import type { ContextCli } from '@src/domain.objects/ContextCli';
import { getAllClonesGroupedByActor } from '@src/domain.operations/clone/getAllClonesGroupedByActor';
import { getCloneReachState } from '@src/domain.operations/clone/getCloneReachState';
import type { MechTreeDir } from '@src/domain.operations/mech/invocation/genMechTreeDir';

import { getAllMechQuarantineOrdersPicked } from './getAllMechQuarantineOrdersPicked';

/**
 * .what = each clone that a quarantine here is for, alone, and that is gone
 * .why = a clone that crashed lifted naught as it ended, so an init does it for it
 *
 * .note = one that the grove's own names may be of some other worktree. it is gone only where it is found
 *   here, and dead
 */
export const getAllMechQuarantinedClonesGone = async (
  _input: Record<string, never>,
  context: { cli: ContextCli; tree: MechTreeDir },
): Promise<string[]> => {
  const { picked } = getAllMechQuarantineOrdersPicked(
    { pick: { skill: null, trigg: null, clone: null }, among: 'here' },
    context,
  );
  const wanted = picked.flatMap(({ reach }) =>
    reach.clone === null ? [] : [{ serial: reach.clone, tree: reach.tree }],
  );
  if (wanted.length === 0) return [];
  const clones = getAllClonesGroupedByActor({
    repoPath: context.cli.gitroot,
  }).flatMap((one) => one.clones);
  const gone = await Promise.all(
    Array.from(wanted, async ({ serial, tree }) => {
      const clone = clones.find((one) => one.serial === serial);
      const isGone = clone
        ? (await getCloneReachState({ clone })) === 'DEAD'
        : tree !== null;
      return isGone ? [serial] : [];
    }),
  );
  return [...new Set(gone.flat())];
};
