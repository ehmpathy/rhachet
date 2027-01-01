import { type IsoTimeStamp, sleep, toMillisecondsSinceEpoch } from 'iso-time';

import type { MechKeeperBox } from '@src/domain.objects/mech/MechKeeperBox';
import type { MechBoxCompiled } from '@src/domain.operations/mech/budget/asMechSlicesOfBudgetsText';
import { isCgroupPopulated } from '@src/infra/cgroup/isCgroupPopulated';
import { getAllJournalOomKills } from '@src/infra/systemd/getAllJournalOomKills';

import { join } from 'node:path';
import type { MechKeeperBoxTrace } from './asMechKeeperBreaches';
import { getOneMechKeeperBoxCounts } from './getOneMechKeeperBoxCounts';

/**
 * systemd 255 writes the line of a kill once the slice is empty, some 28 ms later, and not before. so an empty box is asked for half a
 * second, and any other once. where it comes later yet, the strike goes by the kernel's own count
 */
const LOOKS = { every: { milliseconds: 50 }, most: 10 };

/**
 * .what = what the kernel and the journal tell of one keeper's box now; null where its node isn't there
 *
 * .note = the journal is asked only where the kernel ended a process in it since `read`: that call is some 10 ms
 */
export const getOneMechKeeperBoxTrace = async (
  input: {
    box: Pick<MechBoxCompiled, 'slice' | 'node' | 'sums'>;

    /** what was known of it before */
    read: Pick<MechKeeperBox, 'boot' | 'node' | 'killed' | 'readAt'>;
  },
  context: { root: string },
): Promise<MechKeeperBoxTrace | null> => {
  const { box, read } = input;
  const counts = getOneMechKeeperBoxCounts({ box }, context);
  if (!counts) return null;
  const isSame = counts.boot === read.boot && counts.node === read.node;
  return {
    ...counts,
    killsAt: await getAllKillsOnceTold({
      unit: box.slice,
      node: join(context.root, box.node),
      most: (counts.ram?.killed ?? 0) - (isSame ? read.killed : 0),
      after: read.readAt,
    }),
  };
};

/** the lines there are of so many kills; none where the journal has none of them in time */
const getAllKillsOnceTold = async (input: {
  unit: string;
  node: string;
  most: number;
  after: IsoTimeStamp;
}): Promise<IsoTimeStamp[]> => {
  if (input.most <= 0) return [];
  const looks = isCgroupPopulated(input) ? 1 : LOOKS.most;
  const after = toMillisecondsSinceEpoch(input.after);
  for (let look = 1; ; look++) {
    const found = getAllJournalOomKills(input).filter(
      (time) => toMillisecondsSinceEpoch(time) > after,
    );
    if (found.length > 0 || look >= looks) return found;
    await sleep(LOOKS.every);
  }
};
