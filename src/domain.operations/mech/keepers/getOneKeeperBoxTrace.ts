import { type IsoTimeStamp, sleep, toMillisecondsSinceEpoch } from 'iso-time';

import type { KeeperBox } from '@src/domain.objects/mech/KeeperBox';
import type { MechBoxCompiled } from '@src/domain.operations/mech/budget/asMechSlicesOfBudgetsText';
import { getOneCgroupOoms } from '@src/infra/cgroup/getOneCgroupOoms';
import { getTextOfCgroup } from '@src/infra/cgroup/getTextOfCgroup';
import { isCgroupPopulated } from '@src/infra/cgroup/isCgroupPopulated';
import { getFileContentOrNull } from '@src/infra/filesystem/getFileContentOrNull';
import { getFileStatOrNull } from '@src/infra/filesystem/getFileStatOrNull';
import { getAllJournalOomKills } from '@src/infra/systemd/getAllJournalOomKills';

import { join } from 'node:path';
import type { KeeperBoxTrace } from './asKeeperBreaches';

/**
 * systemd writes the line of a kill as the slice is empty, some 28 ms later, and not before, probed by
 * `rhx mech.journal.kill.probe`. so an empty box is asked for half a second, and any other once
 */
const LOOKS = { every: { milliseconds: 50 }, most: 10 };

/**
 * .what = what the kernel and the journal tell of one keeper's box now; null where its node isn't there
 *
 * .note = the journal is asked only where the kernel ended a process in it since `read`: that call is some 10 ms
 */
export const getOneKeeperBoxTrace = async (
  input: {
    box: Pick<MechBoxCompiled, 'slice' | 'node' | 'sums'>;

    /** what was known of it before */
    read: Pick<KeeperBox, 'boot' | 'node' | 'killed' | 'readAt'>;
  },
  context: { root: string },
): Promise<KeeperBoxTrace | null> => {
  const { read } = input;
  const { slice, node, sums } = input.box;
  const at = join(context.root, node);
  const stat = getFileStatOrNull({ path: at });
  if (!stat?.isDirectory()) return null;
  const boot = (
    getFileContentOrNull({ path: '/proc/sys/kernel/random/boot_id' }) ?? ''
  ).trim();
  const ooms = getOneCgroupOoms({ node: at });
  const metOwnOf = (one: string): number =>
    getOneCgroupOoms({ node: join(context.root, one) })?.met.own ?? 0;

  // `max` is no count: it has no cap
  const countOf = (file: string): number | null => {
    const text = getTextOfCgroup({ node: at, file }).trim();
    return /^\d+$/.test(text) ? Number(text) : null;
  };
  const isSame = boot === read.boot && stat.ino === read.node;
  return {
    boot,
    node: stat.ino,
    ram: ooms && {
      killed: ooms.killed,
      met: {
        ...ooms.met,
        role: metOwnOf(sums.role),
        repo: metOwnOf(sums.repo),
      },
    },
    ramMost: countOf('memory.max'),
    tasks: { peak: countOf('pids.peak'), most: countOf('pids.max') },
    killsAt: await getAllKillsOnceTold({
      unit: slice,
      node: at,
      most: (ooms?.killed ?? 0) - (isSame ? read.killed : 0),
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
