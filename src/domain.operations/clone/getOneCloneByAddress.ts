import { ConstraintError } from 'helpful-errors';

import type { CloneOndisk } from '@src/domain.objects/CloneOndisk';

import { asCloneRef } from './asCloneRef';
import { getOneCloneByRef } from './getOneCloneByRef';

/**
 * .what = find the clone an `@:<slug|serial>` address names, or fail loud
 * .why = `clone say` and the `clone brain` verbs all turn a typed address into a clone,
 *   and an unknown address must fail with one message and one fix, never a no-op
 */
export const getOneCloneByAddress = (input: {
  repoPath: string;
  address: string;
}): CloneOndisk => {
  const cloneFound = getOneCloneByRef({
    repoPath: input.repoPath,
    ref: asCloneRef({ raw: input.address }),
  });

  // an unknown address fails loud, never a silent no-op
  if (cloneFound === null)
    throw new ConstraintError(`no clone answers to '${input.address}'`, {
      hint: 'list clones with `rhx clone list`',
    });
  return cloneFound;
};
