import { MalfunctionError } from 'helpful-errors';

import { daoMechQuarantineOrder } from '@src/access/daos/daoMechQuarantineOrder';
import { asMechQuarantineDir } from '@src/access/daos/daoMechQuarantineOrder/asMechQuarantineDir';
import type { MechQuarantineOrder } from '@src/domain.objects/mech/MechQuarantineOrder';
import { findsertAgentEphemeralGitignore } from '@src/domain.operations/invoke/link/findsertAgentEphemeralGitignore';
import { asMechDiskCureText } from '@src/domain.operations/mech/text/asMechDiskCureText';
import type { MechTreeOnDisk } from '@src/domain.operations/mech/tree/genMechTreeOnDisk';
import { asDiskRefusalOrNull } from '@src/infra/filesystem/asDiskRefusalOrNull';

import { join } from 'node:path';

/**
 * .what = where a marker came to be: on the disk, or in ram for now, since that disk would not take it
 */
export type MechMarkerWritten =
  | { kind: 'written'; path: string }
  | { kind: 'unwritten'; path: string; cause: string };

/**
 * .what = write a quarantine's marker, for whoever has that skill's lock
 * .why = by strikes or by hand, one marker is written one way: its worktree's link first, so that one look
 *   finds every worktree that has any (F349)
 *
 * .note = a disk that is full keeps no skill at work: the marker waits in the runtime dir, which is in ram,
 *   and binds from there till a retry lands it (`[i009]`)
 */
export const setMechQuarantineMarkerWithinLock = (
  input: { order: MechQuarantineOrder },
  context: { tree: MechTreeOnDisk },
): MechMarkerWritten => {
  const { order } = input;
  const { tree, tree8, dir } = context.tree;
  if (order.tree === null)
    return {
      kind: 'written',
      ...daoMechQuarantineOrder.set({
        place: { kind: 'grove' },
        reach: order,
        order,
      }),
    };
  try {
    findsertAgentEphemeralGitignore({
      dir: join(tree, '.agent', '.cache'),
      kind: 'cache',
    });
    daoMechQuarantineOrder.trees.set({ tree, tree8 });
    const place = { kind: 'tree', tree } as const;
    const { path } = daoMechQuarantineOrder.set({ place, reach: order, order });

    // the one in ram was for want of this one
    if (dir !== null)
      daoMechQuarantineOrder.del({
        place: { kind: 'unwritten', runtime: dir },
        reach: order,
      });
    return { kind: 'written', path };
  } catch (error) {
    const cause = asDiskRefusalOrNull({ error });
    if (cause === null) throw error;
    if (dir === null)
      throw new MalfunctionError('this quarantine could not be set', {
        dir: asMechQuarantineDir({ place: { kind: 'tree', tree } }),
        found: cause,
        note: 'this shell has no runtime dir, where it would wait for the disk',
        hint: `${asMechDiskCureText({ cause })}, then set it again`,
      });
    const place = { kind: 'unwritten', runtime: dir } as const;
    const { path } = daoMechQuarantineOrder.set({ place, reach: order, order });
    return { kind: 'unwritten', path, cause };
  }
};
