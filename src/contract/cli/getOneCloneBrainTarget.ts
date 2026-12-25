import type { CloneOndisk } from '@src/domain.objects/CloneOndisk';
import { getOneCloneByAddress } from '@src/domain.operations/clone/getOneCloneByAddress';

import { asCloneBrainTargetAddress } from './asCloneBrainTargetAddress';

/**
 * .what = the clone a `clone brain` verb acts on: `--clone`, else the caller's own clone
 * .why = get, set, and unpin each find their clone the same way; one owner keeps the
 *   order (flag, then self, then refuse) and the hint shape the same across all three
 */
export const getOneCloneBrainTarget = (input: {
  repoPath: string;
  cloneFlag: string | null;
  callerSerial: string | null;
  usage: string;
}): CloneOndisk =>
  getOneCloneByAddress({
    repoPath: input.repoPath,
    address: asCloneBrainTargetAddress({
      cloneFlag: input.cloneFlag,
      callerSerial: input.callerSerial,
      usage: input.usage,
    }),
  });
