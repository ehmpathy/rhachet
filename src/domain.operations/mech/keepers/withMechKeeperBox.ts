import type { MechBoxCompiled } from '@src/domain.operations/mech/budget/asMechSlicesOfBudgetsText';
import { getAllMechSlicesCompiled } from '@src/domain.operations/mech/budget/getAllMechSlicesCompiled';
import { withMechSliceLock } from '@src/domain.operations/mech/sum/withMechSliceLock';

import type { ContextMechKeeper } from './genContextMechKeeper';

/**
 * .what = do a piece of work on the box of one keeper, under that box's lock; null where the skill is no keeper
 * .why = whoever strikes for a box, shuts it, or opens it takes turns, and goes by what binds: the flat file
 */
export const withMechKeeperBox = async <T>(
  input: { skill: string },
  context: ContextMechKeeper,
  logic: (box: MechBoxCompiled) => Promise<T>,
): Promise<T | null> => {
  const { tree } = context;
  const { boxes } = getAllMechSlicesCompiled({ gitroot: tree.tree });
  const box = boxes.find((one) => one.skill === input.skill);
  return box
    ? withMechSliceLock({ slice: box.slice, tree }, () => logic(box))
    : null;
};
