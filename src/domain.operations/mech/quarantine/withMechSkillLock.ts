import { MECH_BUILTIN_LIMITS } from '@src/domain.objects/mech/MECH_BUILTIN_LIMITS';
import { asMechLockPath } from '@src/domain.operations/mech/invocation/asMechLockPath';
import type { MechTreeDir } from '@src/domain.operations/mech/invocation/genMechTreeDir';
import { withFileLock } from '@src/infra/lock/withFileLock';

import { dirname } from 'node:path';

/**
 * .what = change one skill's strikes, markers, lifts, or `struck` marks, with no peer at them
 * .why = a strike, a `del`, and a late write of a marker each read before they write. so they take turns, by
 *   one lock per skill: a worktree's own, or the box's for what binds every worktree (contract 19)
 *
 * .note = never asked for from inside itself, since it would wait on itself
 */
export const withMechSkillLock = async <T>(
  input: { skill: string | null; of: 'tree' | 'grove'; tree: MechTreeDir },
  logic: () => Promise<T>,
): Promise<T> =>
  withFileLock(
    {
      path: asMechLockPath({
        dir: input.of === 'grove' ? dirname(input.tree.dir) : input.tree.dir,
        of: { kind: 'skill', name: input.skill ?? '*' },
      }),
      wait: MECH_BUILTIN_LIMITS.box.lockWait,
    },
    logic,
  );
