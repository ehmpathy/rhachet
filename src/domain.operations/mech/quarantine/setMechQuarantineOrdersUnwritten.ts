import { daoMechQuarantineOrder } from '@src/access/daos/daoMechQuarantineOrder';
import type { MechTreeDir } from '@src/domain.operations/mech/tree/genMechTreeDir';
import { withFileLockIfFree } from '@src/infra/lock/withFileLockIfFree';

import { asMechSkillLockPath } from './asMechSkillLockPath';
import {
  type MechMarkerWritten,
  setMechQuarantineMarkerWithinLock,
} from './setMechQuarantineMarkerWithinLock';

/**
 * .what = write each marker that waits in ram for its worktree's disk
 * .why = one in ram binds till a reboot, and a quarantine lasts till someone lifts it (`[i009]`)
 *
 * .note = under that skill's lock, and only while its copy is there: a `del` that came first took the copy
 *   along, so no lift is undone by a late write
 * .note = where a peer is at that skill, it is passed by. it binds from ram, and each settler and each stop tries
 *   it again, so no stop waits on a peer
 * .note = one that can't be read is left where it is. it binds from there, and a `del` lifts it
 */
export const setMechQuarantineOrdersUnwritten = async (
  _input: Record<string, never>,
  context: { tree: MechTreeDir },
): Promise<MechMarkerWritten[]> => {
  const { tree, dir } = context.tree;
  const unwritten = { kind: 'unwritten', runtime: dir } as const;
  const done: MechMarkerWritten[] = [];
  for (const { reach } of daoMechQuarantineOrder.get.all({
    place: unwritten,
  })) {
    if (reach === null) continue;
    const { skill, trigg, clone } = reach;
    const of = { skill, trigg, clone };
    const work = await withFileLockIfFree(
      { path: asMechSkillLockPath({ skill, of: 'tree', tree: context.tree }) },
      async (): Promise<MechMarkerWritten | null> => {
        const waits = daoMechQuarantineOrder.get.one({
          place: unwritten,
          reach: of,
        });
        if (!waits?.order) return null;

        // one set since is on the disk by now, and is the later word
        const place = { kind: 'tree', tree } as const;
        const onDisk = daoMechQuarantineOrder.get.one({ place, reach: of });
        if (!onDisk)
          return setMechQuarantineMarkerWithinLock(
            { order: waits.order },
            context,
          );
        daoMechQuarantineOrder.del({ place: unwritten, reach: of });
        return { kind: 'written', path: onDisk.path };
      },
    );
    if (work.lock === 'ours' && work.output) done.push(work.output);
  }
  return done;
};
