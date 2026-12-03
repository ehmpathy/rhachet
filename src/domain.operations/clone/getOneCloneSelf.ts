import { ConstraintError, MalfunctionError } from 'helpful-errors';

import type { CloneOndisk } from '@src/domain.objects/CloneOndisk';

import { getOneCloneByRef } from './getOneCloneByRef';

/**
 * .what = the clone this process runs in, found on disk by the serial its spawn injected
 * .why = `@self` and every hook that acts on its own clone ask one question: which on-disk
 *   clone is this process? one owner keeps the env read, the outside refusal, and the
 *   stale fault identical for each caller
 *
 * .note = outside a clone (no serial) it fails loud as a ConstraintError; the caller
 *   supplies the hint, since each verb names a clone by its own flag or positional
 * .note = a serial that names no on-disk clone is a MalfunctionError, never a lookup of
 *   some other clone: the process inherited the env of a clone since pruned
 */
export const getOneCloneSelf = (input: {
  repoPath: string;
  serial: string | null;
  hintOutside: string;
}): CloneOndisk => {
  // outside a clone, no clone is this process
  if (!input.serial)
    throw new ConstraintError(
      '@self names the clone this process runs in, and this process runs in none',
      { hint: input.hintOutside },
    );

  // inside a clone, its serial names it
  const self = getOneCloneByRef({
    repoPath: input.repoPath,
    ref: { by: 'serial', serial: input.serial },
  });
  if (self === null)
    throw new MalfunctionError('the clone env serial names no on-disk clone', {
      serial: input.serial,
      hint: 'the clone record is not found under this directory; run from the clone repo root, or if the clone was pruned, enroll a fresh one with `rhx enroll`; list clones with `rhx clone list`',
    });
  return self;
};
