import { MalfunctionError } from 'helpful-errors';

import type { CloneOndisk } from '@src/domain.objects/CloneOndisk';
import { getHomeHash } from '@src/infra/host/getHomeHash';

import { asCloneReachError } from './asCloneReachError';
import { getCloneReachState } from './getCloneReachState';
import { getCloneSocketPath } from './getCloneSocketPath';

/**
 * .what = the dispatch socket of a LIVE clone, or a loud reach error for a DEAF or DEAD one
 * .why = every verb that dispatches into a clone (`clone say`, `clone brain set`) must
 *   refuse a clone that cannot hear before it writes aught, with the fix named
 */
export const getCloneLiveSocketPath = async (input: {
  clone: CloneOndisk;
}): Promise<string> => {
  // a non-live clone cannot take a dispatch — fail loud, name the fix
  const reachState = await getCloneReachState({ clone: input.clone });
  if (reachState !== 'LIVE')
    throw asCloneReachError({
      reachState,
      cloneHostHash: input.clone.hostHash,
      currentHostHash: getHomeHash(),
    });

  // a LIVE clone always has a socket path; a null here is a real defect
  const socketPath = getCloneSocketPath({ serial: input.clone.serial });
  if (socketPath === null)
    throw new MalfunctionError('a live clone reported no socket path', {
      serial: input.clone.serial,
    });
  return socketPath;
};
