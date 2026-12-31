import { MalfunctionError } from 'helpful-errors';
import { sleep, toMilliseconds } from 'iso-time';

import { MECH_BUILTIN_LIMITS } from '@src/domain.objects/mech/MECH_BUILTIN_LIMITS';
import type { MechBoxRef } from '@src/domain.objects/mech/MechBoxRef';
import { isCgroupPopulated } from '@src/infra/cgroup/isCgroupPopulated';
import { setCgroupEnded } from '@src/infra/cgroup/setCgroupEnded';
import { setProcOutOfCgroup } from '@src/infra/cgroup/setProcOutOfCgroup';
import { getFileStatOrNull } from '@src/infra/filesystem/getFileStatOrNull';
import { execSystemctlUser } from '@src/infra/systemd/execSystemctlUser';

import { join } from 'node:path';
import { asMechKeeperCallsNode } from './asMechKeeperCallsNode';
import type { ContextMechKeeper } from './genContextMechKeeper';

/** how often the kernel is asked whether the box is gone by now */
const LOOK_EVERY = { milliseconds: 50 };

/**
 * .what = end all that is in a keeper's box, for good: its slice is masked first, so that no one starts a
 *   process in it again. for whoever has its lock already
 * .why = an engine that restarts its own would have it back in a moment, after a kill or a plain stop
 *
 * .note = it leaves the box masked. to open it is its caller's to say
 * .note = where systemd is late or says no, the rest is done all the same, and `faults` tells of it: what is
 *   up ends either way, though it may come back
 */
export const setMechKeeperBoxEmptiedWithinLock = async (
  input: { box: MechBoxRef },
  context: Pick<ContextMechKeeper, 'root' | 'path'>,
): Promise<{ faults: string[] }> => {
  const { slice, node } = input.box;
  const calls = asMechKeeperCallsNode({ node });
  const nodes = [join(context.root, node), join(context.root, calls)];

  // a keeper's own skill may ask for this, and would end itself midway
  setProcOutOfCgroup({ under: [node, calls], into: 'rhachet.gates' });

  const faults: string[] = [];
  for (const args of [
    ['mask', slice],
    ['stop', '--no-block', slice],
  ])
    await execSystemctlUser({
      args,
      path: context.path,
      wait: MECH_BUILTIN_LIMITS.box.unitWait,
    }).catch((error: unknown) => {
      if (!(error instanceof MalfunctionError)) throw error;
      faults.push(`systemctl --user ${args.join(' ')} did not work`);
    });

  // one that was on its way in may start late, so each look ends whatever is there by then
  const isDone = (): boolean => {
    for (const one of nodes) setCgroupEnded({ node: one });
    return (
      getFileStatOrNull({ path: join(context.root, node) }) === null &&
      !nodes.some((one) => isCgroupPopulated({ node: one }))
    );
  };
  const looks = Math.ceil(
    toMilliseconds(MECH_BUILTIN_LIMITS.box.sliceWait) /
      toMilliseconds(LOOK_EVERY),
  );
  for (let look = 0; look < looks; look++) {
    if (isDone()) return { faults };
    await sleep(LOOK_EVERY);
  }
  return { faults: [...faults, `${slice} is still there`] };
};
