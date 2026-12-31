import { daoMechKeeperBox } from '@src/access/daos/daoMechKeeperBox';
import { getAllMechQuarantineOrdersInReach } from '@src/domain.operations/mech/quarantine/getAllMechQuarantineOrdersInReach';

import { asCloneOfReach } from './asCloneOfReach';
import type { ContextMechKeeper } from './genContextMechKeeper';
import { setMechKeeperBoxOpenWithinLock } from './setMechKeeperBoxOpenWithinLock';
import { withMechKeeperBox } from './withMechKeeperBox';

/**
 * .what = let the box of a keeper be filled again, as its quarantine is lifted; null where the skill is no keeper
 *
 * .note = one that a marker covers yet, on the trigg that filled it, stays shut: a wider one, or one set since
 */
export const setMechKeeperBoxOpen = (
  input: { skill: string },
  context: ContextMechKeeper,
): Promise<{ box: 'opened' | 'as-it-was' } | null> =>
  withMechKeeperBox(input, context, async ({ skill, slice }) => {
    const { tree, dir } = context.tree;
    const line = daoMechKeeperBox.get({ tree, skill });
    const orders = line
      ? getAllMechQuarantineOrdersInReach(
          { skill, trigg: line.trigg, clone: asCloneOfReach(line) },
          { tree, runtime: dir },
        )
      : [];
    return orders.length > 0
      ? { box: 'as-it-was' }
      : setMechKeeperBoxOpenWithinLock({ slice }, context);
  });
