import { MalfunctionError } from 'helpful-errors';
import type { IsoTimeStamp } from 'iso-time';

import { daoMechKeeperBox } from '@src/access/daos/daoMechKeeperBox';
import type { MechBoxBreachKey } from '@src/domain.objects/mech/MechBudgetKey';
import type { MechBoxCompiled } from '@src/domain.operations/mech/budget/asMechSlicesOfBudgetsText';
import { getAllMechQuarantineOrdersInReach } from '@src/domain.operations/mech/quarantine/getAllMechQuarantineOrdersInReach';
import { isCgroupPopulated } from '@src/infra/cgroup/isCgroupPopulated';
import { isSystemdUnitMasked } from '@src/infra/systemd/isSystemdUnitMasked';

import { join } from 'node:path';
import { asCloneOfReach } from './asCloneOfReach';
import {
  asMechKeeperBreaches,
  type MechKeeperBreach,
} from './asMechKeeperBreaches';
import { asMechKeeperCallsNode } from './asMechKeeperCallsNode';
import type { ContextMechKeeper } from './genContextMechKeeper';
import { getOneMechKeeperBoxTrace } from './getOneMechKeeperBoxTrace';
import { setMechKeeperBoxEmptiedWithinLock } from './setMechKeeperBoxEmptiedWithinLock';
import { setMechKeeperBoxOpenWithinLock } from './setMechKeeperBoxOpenWithinLock';
import { setMechKeeperBreachRecorded } from './setMechKeeperBreachRecorded';

/**
 * .what = what came of a look at a box
 */
export interface MechKeeperBoxSettled {
  /** `shut`: all in it ended, and its slice is masked. `reopened`: all in it ended, and it may be filled again */
  box: 'as-it-was' | 'shut' | 'reopened';

  /** what broke in it since the last read */
  breaches: MechKeeperBreach[];

  /** each key whose breach this kernel can't tell of */
  unkept: MechBoxBreachKey[];

  /** what systemd did not do, in words */
  faults: string[];
}

/**
 * .what = have a keeper's box be as what is read of it says: each breach struck for, and the box ended where it
 *   may not go on. for whoever has its lock already
 * .why = whoever asks may have looked before it had the lock, and a sound call may have opened the box since.
 *   so all is read again here, and one operation alone strikes for a box or ends one (F333)
 *
 * .note = the strikes come first and the line last, so a crash in between reads the same again, under the same
 *   names. both come before the end of the box, which takes the kernel's counts with it
 * .note = `asked: 'end'` ends it whatever is read, as `keepers del` does
 */
export const setMechKeeperBoxSettledWithinLock = async (
  input: { box: MechBoxCompiled; asked: 'look' | 'end'; now: IsoTimeStamp },
  context: ContextMechKeeper,
): Promise<MechKeeperBoxSettled> => {
  const { box, now } = input;
  const { skill, slice, node } = box;
  const { tree, dir } = context.tree;

  // strike for what isn't read yet, on whoever filled it
  const line = daoMechKeeperBox.get({ tree, skill });
  const trace =
    line && (await getOneMechKeeperBoxTrace({ box, read: line }, context));
  const read = line && trace && asMechKeeperBreaches({ box: line, trace, now });
  if (read) {
    for (const breach of read.breaches)
      await setMechKeeperBreachRecorded(
        { breach, filled: read.box, box, now },
        context,
      );
    daoMechKeeperBox.set({ tree, box: read.box });
  }
  const breaches = read?.breaches ?? [];
  const unkept = read?.unkept ?? [];

  // is it to end, by what is read now?
  const isCovered = (): boolean =>
    line !== null &&
    getAllMechQuarantineOrdersInReach(
      { skill, trigg: line.trigg, clone: asCloneOfReach(line) },
      { tree, runtime: dir },
    ).length > 0;
  const isUp = [node, asMechKeeperCallsNode({ node })].some((one) =>
    isCgroupPopulated({ node: join(context.root, one) }),
  );
  const isMasked = isSystemdUnitMasked({ unit: slice });
  const isPastDepth = breaches.some(
    (one) => one.kind === 'strike' && one.breach.key === 'proc.depth',
  );
  const isShut = isMasked && !isUp;
  const isToEnd =
    !isShut &&
    (input.asked === 'end' || isMasked || isPastDepth || isCovered());
  if (!isToEnd) return { box: 'as-it-was', breaches, unkept, faults: [] };

  // one that went past its depth alone may go on, with a strike more
  const { faults } = await setMechKeeperBoxEmptiedWithinLock({ box }, context);
  const mayGoOn =
    input.asked === 'look' && isPastDepth && !isMasked && !isCovered();
  if (!mayGoOn) return { box: 'shut', breaches, unkept, faults };
  try {
    await setMechKeeperBoxOpenWithinLock({ slice }, context);
    return { box: 'reopened', breaches, unkept, faults };
  } catch (error) {
    // the next invocation there opens it, as after any `del`
    if (!(error instanceof MalfunctionError)) throw error;
    return {
      box: 'shut',
      breaches,
      unkept,
      faults: [...faults, `systemctl --user unmask ${slice} did not work`],
    };
  }
};
