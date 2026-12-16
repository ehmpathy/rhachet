import { MalfunctionError } from 'helpful-errors';

import { getActorOndiskDir } from '@src/domain.operations/actor/enrolled/getActorOndiskDir';
import { getOneRepoPath } from '@src/infra/host/getOneRepoPath';

import { asBootDriftBrainHookFault } from './asBootDriftBrainHookFault';
import { asCloneAddressHuman } from './asCloneAddressHuman';
import { getCloneDir } from './getCloneDir';
import { getOneCloneByRef } from './getOneCloneByRef';
import { setCloneBootDriftNudgeTold } from './setCloneBootDriftNudgeTold';

/**
 * .what = the boot drift notice one clone owes at its stop, latched as told, or null
 * .why = the framework stop sweep (`roles cost --all --when hook.onStop`) checks the clone it
 *        runs in, beside the boot budget and the mod pins, so one hook names every drift a stop
 *        must report
 *
 * .note = null when the process is no clone (no serial), or when no notice is owed: under the
 *         threshold, already told for this drift, or a clone from before boot drift
 * .note = a fault is recast as a malfunction (`asBootDriftBrainHookFault`), so a drift fault alone
 *         never exits 2 and never blocks a stop
 */
export const setCloneBootDriftNoticeForStop = (input: {
  cwd: string;
  serial: string | null;
}): { lines: string[] } | null => {
  // a process that is no clone has no spawn to drift from
  if (!input.serial) return null;
  const serial = input.serial;

  try {
    // this clone, by its serial
    const self = getOneCloneByRef({
      repoPath: getOneRepoPath({ from: input.cwd }),
      ref: { by: 'serial', serial },
    });
    if (self === null)
      throw new MalfunctionError(
        'the clone env serial names no on-disk clone',
        {
          serial,
          hint: 'the clone record is gone; enroll a fresh clone with `rhx enroll`, or list clones with `rhx clone list`',
        },
      );

    // silent unless a notice is owed; the op latches it as told before it returns
    const actorDir = getActorOndiskDir({
      repoPath: self.actor.repoPath,
      exid: self.actor.exid,
    });
    const nudge = setCloneBootDriftNudgeTold({
      actorDir,
      cloneDir: getCloneDir({ actorDir, serial: self.serial }),
      serial: self.serial,
      address: asCloneAddressHuman(self),
    });
    if (nudge === null) return null;
    return { lines: nudge.lines };
  } catch (error) {
    // a constraint would exit 2 and block the stop, so it is recast to a malfunction
    throw asBootDriftBrainHookFault({ error, serial });
  }
};
