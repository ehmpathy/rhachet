import { MECH_BUILTIN_LIMITS } from '@src/domain.objects/mech/MECH_BUILTIN_LIMITS';
import { asMechLockPath } from '@src/domain.operations/mech/invocation/asMechLockPath';
import type { MechTreeDir } from '@src/domain.operations/mech/invocation/genMechTreeDir';
import { withFileLock } from '@src/infra/lock/withFileLock';

/**
 * .what = do a piece of work while one slice of a worktree, and the line of the box that is it, are ours
 * .why = whoever makes one, caps it, strikes for it, or shuts it takes turns with each other
 *
 * .note = never asked for from inside itself: what has it already calls a part named `…WithinLock`
 */
export const withMechSliceLock = <T>(
  input: { slice: string; tree: MechTreeDir },
  logic: () => Promise<T>,
): Promise<T> =>
  withFileLock(
    {
      path: asMechLockPath({
        dir: input.tree.dir,
        of: { kind: 'slice', name: input.slice },
      }),
      wait: MECH_BUILTIN_LIMITS.box.lockWait,
    },
    logic,
  );
