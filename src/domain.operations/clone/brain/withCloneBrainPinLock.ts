import type { CloneOndisk } from '@src/domain.objects/CloneOndisk';
import { withRepoMutex } from '@src/infra/lock/withRepoMutex';

import { getCloneBrainPinPath } from './getCloneBrainPinPath';

/**
 * .what = run a section under one clone's pin mutex, so every pin read that a write or a
 *   dispatch depends on sees no peer write land in between
 * .why = a `set --pin`, an `unpin`, and a brain swap say each read the pin, then act on it;
 *   two of them on one clone take turns, so a pin check is never stale by the time it acts
 *
 * .note = keyed on the pin file, via `withRepoMutex` (inventory.of=requirements.case=6)
 * .note = NOT reentrant: a section that owns it calls no other locked pin op
 */
export const withCloneBrainPinLock = <T>(
  input: { clone: CloneOndisk },
  logic: () => Promise<T>,
): Promise<T> =>
  withRepoMutex(
    {
      repoPath: input.clone.actor.repoPath,
      path: getCloneBrainPinPath({ clone: input.clone }),
    },
    logic,
  );
