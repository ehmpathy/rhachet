import {
  asIsoTimeStamp,
  type IsoTimeStamp,
  toMillisecondsSinceEpoch,
} from 'iso-time';

import { MECH_CACHE_DIR } from '@src/domain.objects/mech/MECH_CACHE_DIR';
import { delFileSync } from '@src/infra/filesystem/delFileSync';
import { getFileContentOrNull } from '@src/infra/filesystem/getFileContentOrNull';
import { setFileAtomic } from '@src/infra/setFileAtomic';

import { join } from 'node:path';

/** which cron, by its name for as long as it is installed */
interface MechCronRef {
  tree: string;
  trigg8: string;
}

/**
 * .what = the last tick that a cron met, one small file per cron
 * .why = a timer wakes more often than some periods, late after a sleep, and again right after a long
 *   invocation. so a wake asks "was this tick met", and never "is it a tick right now" (F144)
 *
 * .note = it only goes forward: an older tick over a later one leaves the later
 * .note = one that can't be read is as one that isn't there
 */
export const daoMechCronTick = {
  get: (input: MechCronRef): { tick: IsoTimeStamp | null } => {
    const text = getFileContentOrNull({ path: asPathOfTick(input) })?.trim();
    if (!text || Number.isNaN(Date.parse(text))) return { tick: null };
    return { tick: asIsoTimeStamp(new Date(text)) };
  },
  set: {
    /** by an install: a new cron waits for its first tick, and one from before keeps its own */
    findsert: (input: MechCronRef & { tick: IsoTimeStamp }): void => {
      if (daoMechCronTick.get(input).tick === null) setTick(input);
    },

    /** by a wake */
    upsert: (input: MechCronRef & { tick: IsoTimeStamp }): void => {
      const { tick } = daoMechCronTick.get(input);
      const isLater =
        tick === null ||
        toMillisecondsSinceEpoch(input.tick) > toMillisecondsSinceEpoch(tick);
      if (isLater) setTick(input);
    },
  },
  del: (input: MechCronRef): void => delFileSync({ path: asPathOfTick(input) }),
};

const asPathOfTick = (input: MechCronRef): string =>
  join(input.tree, MECH_CACHE_DIR, 'ticks', input.trigg8);

const setTick = (input: MechCronRef & { tick: IsoTimeStamp }): void =>
  setFileAtomic(
    { path: asPathOfTick(input), content: `${input.tick}\n` },
    { mode: 0o600 },
  );
