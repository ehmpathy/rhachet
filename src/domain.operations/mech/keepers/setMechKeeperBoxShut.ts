import type { IsoTimeStamp } from 'iso-time';

import type { ContextMechKeeper } from './genContextMechKeeper';
import {
  type MechKeeperBoxSettled,
  setMechKeeperBoxSettledWithinLock,
} from './setMechKeeperBoxSettledWithinLock';
import { withMechKeeperBox } from './withMechKeeperBox';

/**
 * .what = end all that one keeper keeps up, as `keepers del` asks; null where the skill is no keeper
 *
 * .note = what broke in it and wasn't read yet is struck for first, so a `del` hides none
 * .note = the next invocation of that keeper opens it
 */
export const setMechKeeperBoxShut = (
  input: { skill: string; now: IsoTimeStamp },
  context: ContextMechKeeper,
): Promise<MechKeeperBoxSettled | null> =>
  withMechKeeperBox(input, context, (box) =>
    setMechKeeperBoxSettledWithinLock(
      { box, asked: 'end', now: input.now },
      context,
    ),
  );
