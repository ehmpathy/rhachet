import { MalfunctionError } from 'helpful-errors';

import type { CloneOndisk } from '@src/domain.objects/CloneOndisk';

import { asCloneReachError } from './asCloneReachError';
import { getCloneReachState } from './getCloneReachState';
import { getCloneSocketPath } from './getCloneSocketPath';

/**
 * .what = the dispatch socket of a LIVE clone, or a loud reach error for a DEAF or DEAD one
 * .why = every verb that dispatches into a clone (`clone say`, `clone brain set`) must
 *   refuse a clone that cannot hear before it writes aught, with the fix named
 *
 * .note = the host the caller runs on is an input, so the reach error can say whether
 *   the dead clone lived on this host or another
 */
export const getCloneLiveSocketPath = async (input: {
  clone: CloneOndisk;
  currentHostHash: string;
}): Promise<string> => {
  // a non-live clone cannot take a dispatch — fail loud, name the fix
  const reachState = await getCloneReachState({ clone: input.clone });
  if (reachState !== 'LIVE')
    throw asCloneReachError({
      reachState,
      cloneHostHash: input.clone.hostHash,
      currentHostHash: input.currentHostHash,
    });

  // a LIVE clone always has a socket path; a null here is a real defect
  const socketPath = getCloneSocketPath({ serial: input.clone.serial });
  if (socketPath === null)
    throw new MalfunctionError('a live clone reported no socket path', {
      serial: input.clone.serial,
      hint: 'the socket path derives from the serial under $XDG_RUNTIME_DIR; check `rhx clone list`, and re-enroll the clone if its socket is gone',
    });
  return socketPath;
};
