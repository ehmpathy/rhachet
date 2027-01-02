import { MECH_BUILTIN_LIMITS } from '@src/domain.objects/mech/MECH_BUILTIN_LIMITS';
import type { MechTreeOnDisk } from '@src/domain.operations/mech/tree/genMechTreeOnDisk';
import { withFileLock } from '@src/infra/lock/withFileLock';

import { asMechSkillLockPath } from './asMechSkillLockPath';

/**
 * .what = change one skill's strikes, markers, lifts, or `struck` notes, with no peer at them
 * .why = a strike, a `del`, and a late write of a marker each read before they write. so they take turns, by
 *   one lock per skill: a worktree's own, or the box's for what binds every worktree (contract 19)
 *
 * .note = never asked for from inside itself, since it would wait on itself
 */
export const withMechSkillLock = async <T>(
  input: { skill: string | null; of: 'tree' | 'grove'; tree: MechTreeOnDisk },
  logic: () => Promise<T>,
): Promise<T> =>
  withFileLock(
    {
      path: asMechSkillLockPath(input),
      wait: MECH_BUILTIN_LIMITS.box.lockWait,
    },
    logic,
  );
