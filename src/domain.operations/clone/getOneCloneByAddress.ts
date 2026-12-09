import type { CloneOndisk } from '@src/domain.objects/CloneOndisk';

import type { CloneRef } from './asCloneRef';
import { getOneCloneByRef } from './getOneCloneByRef';
import { getOneCloneSelf } from './getOneCloneSelf';

/**
 * .what = the clone a parsed address names, `@self` included — or null when no clone
 *   answers to a slug or serial
 * .why = `say`, `get`, and `boot` read an address the same way, so a self word one verb
 *   accepts is accepted by all three; the relative `@self` casts to the absolute clone here
 *
 * .note = `@self` never returns null: outside a clone or under a stale serial it fails loud
 *   (getOneCloneSelf)
 */
export const getOneCloneByAddress = (input: {
  repoPath: string;
  ref: CloneRef;
  self: { serial: string | null; hintOutside: string };
}): CloneOndisk | null => {
  // the clone this process runs in
  if (input.ref.by === 'self')
    return getOneCloneSelf({
      repoPath: input.repoPath,
      serial: input.self.serial,
      hintOutside: input.self.hintOutside,
    });

  // a clone named by its slug or serial
  return getOneCloneByRef({ repoPath: input.repoPath, ref: input.ref });
};
