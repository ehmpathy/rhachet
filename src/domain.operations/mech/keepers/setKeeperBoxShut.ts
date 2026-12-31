import type { IsoTimeStamp } from 'iso-time';

import type { ContextKeeper } from './genContextKeeper';
import {
  type KeeperBoxSettled,
  setKeeperBoxSettledWithinLock,
} from './setKeeperBoxSettledWithinLock';
import { withKeeperBox } from './withKeeperBox';

/**
 * .what = end all that one keeper keeps up, as `keepers del` asks; null where the skill is no keeper
 *
 * .note = what broke in it and wasn't read yet is struck for first, so a `del` hides none
 * .note = the next invocation of that keeper opens it
 */
export const setKeeperBoxShut = (
  input: { skill: string; now: IsoTimeStamp },
  context: ContextKeeper,
): Promise<KeeperBoxSettled | null> =>
  withKeeperBox(input, context, (box) =>
    setKeeperBoxSettledWithinLock(
      { box, asked: 'end', now: input.now },
      context,
    ),
  );
