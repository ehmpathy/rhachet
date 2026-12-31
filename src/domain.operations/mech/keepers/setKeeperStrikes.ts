import type { IsoTimeStamp } from 'iso-time';

import type { ContextKeeper } from './genContextKeeper';
import {
  type KeeperBoxSettled,
  setKeeperBoxSettledWithinLock,
} from './setKeeperBoxSettledWithinLock';
import { withKeeperBox } from './withKeeperBox';

/**
 * .what = have one keeper's box read: strike for what broke in it since, and end it where a quarantine, or a
 *   breach of its depth, says so; null where the skill is no keeper
 * .why = no one of ours is beside a box as its processes go on. so whoever comes by next asks for this: a gate,
 *   a stop, an init, and a quarantine whose marker is there
 *
 * .note = never asked for by whoever has that skill's lock: a box is taken first, then its skill
 */
export const setKeeperStrikes = (
  input: { skill: string; now: IsoTimeStamp },
  context: ContextKeeper,
): Promise<KeeperBoxSettled | null> =>
  withKeeperBox(input, context, (box) =>
    setKeeperBoxSettledWithinLock(
      { box, asked: 'look', now: input.now },
      context,
    ),
  );
