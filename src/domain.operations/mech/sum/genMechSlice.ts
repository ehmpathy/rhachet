import { MalfunctionError } from 'helpful-errors';

import { MECH_BUILTIN_LIMITS } from '@src/domain.objects/mech/MECH_BUILTIN_LIMITS';
import type { MechBudgetKey } from '@src/domain.objects/mech/MechBudgetKey';
import { asMechLockPath } from '@src/domain.operations/mech/invocation/asMechLockPath';
import { genMechTreeDir } from '@src/domain.operations/mech/invocation/genMechTreeDir';
import { withFileLock } from '@src/infra/lock/withFileLock';

import type { MechSliceCaps } from './asMechSliceText';
import { genMechSliceWithinLock } from './genMechSliceWithinLock';

/**
 * .what = a slice of a worktree's, a sum's or a keeper's box, up and with these caps: made, or capped anew
 *   with all that is alive in it left as it is
 * .why = systemd keeps a slice, and would put back whatever was written there by hand. so this one operation
 *   makes and caps each, by its drop-in (F196)
 *
 * .note = two that ask at once take turns, and the second finds it done
 * .note = `unkept` is each key that the kernel hasn't as asked: it binds no one, and its caller says so
 * .note = `context.path` is the `PATH` that systemctl is found on, with no stand-in of ours in front
 */
export const genMechSlice = async (
  input: { gitroot: string; slice: string; words: string; caps: MechSliceCaps },
  context: { path: string },
): Promise<{ node: string; unkept: MechBudgetKey[] }> => {
  const { slice, words, caps } = input;
  const dir = genMechTreeDir(input);
  if (!dir)
    return MalfunctionError.throw(
      'a slice needs a runtime dir, and none is here',
      {
        slice,
        hint: 'log in to the box itself, so that systemd makes /run/user/<uid>',
      },
    );
  return withFileLock(
    {
      path: asMechLockPath({
        dir: dir.dir,
        of: { kind: 'slice', name: slice },
      }),
      wait: MECH_BUILTIN_LIMITS.box.lockWait,
    },
    () =>
      genMechSliceWithinLock({ tree: dir.tree, slice, words, caps }, context),
  );
};
