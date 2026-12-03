import type { CloneOndisk } from '@src/domain.objects/CloneOndisk';
import { getActorsRootDir } from '@src/domain.operations/actor/enrolled/getActorsRootDir';
import { delBrainAuthHoldersOfClone } from '@src/domain.operations/brain/auth/account/holder/delBrainAuthHoldersOfClone';
import { isErrnoFsFault } from '@src/infra/filesystem/isErrnoFsFault';

import { delClone } from './delClone';

/**
 * .what = sweep the brain auth copy a dead clone holds (case=13), then reap the clone
 * .why = `clone prune` reaps a batch; each clone's outcome is named here, so one bad dir never
 *   stops the batch and never hides in it
 * .note = the sweep goes first: a clone still on disk is one the next prune revisits, so a sweep
 *   fault, or a process killed between the two steps, never strands a copy no prune can reach (r7)
 * .note = a sweep fault keeps the clone, unreaped, and names the copy; a reap fault after a clean
 *   sweep keeps the clone, its copy already gone
 * .note = only a disk's answer (`isErrnoFsFault`) reads as a fault; any other throw is a defect
 *   and escapes
 */
export const delOneCloneWithAccountCopy = (input: {
  home: string;
  clone: CloneOndisk;
  slugsOfClonesKept: string[];
}): {
  serial: string;
  isReaped: boolean;
  isCopySwept: boolean;
  fault: { stage: 'reap' | 'sweep'; message: string } | null;
} => {
  // sweep its account copy; a disk fault keeps the clone, so the next prune revisits it
  const sweep = withFsFaultNamed(() => delBrainAuthHoldersOfClone(input));
  if (sweep.fault !== null)
    return {
      serial: input.clone.serial,
      isReaped: false,
      isCopySwept: false,
      fault: { stage: 'sweep', message: sweep.fault },
    };
  const isCopySwept = (sweep.value?.length ?? 0) > 0;

  // reap the clone; a disk fault leaves it on disk and unreported as reaped
  const reap = withFsFaultNamed(() =>
    delClone({
      clone: input.clone,
      actorsRoot: getActorsRootDir({ repoPath: input.clone.actor.repoPath }),
    }),
  );
  return {
    serial: input.clone.serial,
    isReaped: reap.fault === null,
    isCopySwept,
    fault: reap.fault !== null ? { stage: 'reap', message: reap.fault } : null,
  };
};

/**
 * .what = run a disk write; return its value, or the message of a disk fault it raised
 * .why = the reap and the sweep each turn a disk fault into a named outcome; every other throw
 *   escapes (rule.forbid.failhide)
 */
const withFsFaultNamed = <T>(
  logic: () => T,
): { value: T; fault: null } | { value: null; fault: string } => {
  try {
    return { value: logic(), fault: null };
  } catch (error) {
    if (!isErrnoFsFault(error)) throw error;
    return { value: null, fault: error.message };
  }
};
