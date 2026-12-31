import { daoMechQuarantineOrder } from '@src/access/daos/daoMechQuarantineOrder';
import type { MechQuarantineOrder } from '@src/domain.objects/mech/MechQuarantineOrder';
import { findsertAgentEphemeralGitignore } from '@src/domain.operations/invoke/link/findsertAgentEphemeralGitignore';
import type { MechTreeDir } from '@src/domain.operations/mech/invocation/genMechTreeDir';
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
  context: { tree: MechTreeDir },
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
    daoMechQuarantineOrder.del({
      place: { kind: 'unwritten', runtime: dir },
      reach: order,
    });
    return { kind: 'written', path };
  } catch (error) {
    const cause = asDiskRefusalOrNull({ error });
    if (cause === null) throw error;
    const place = { kind: 'unwritten', runtime: dir } as const;
    const { path } = daoMechQuarantineOrder.set({ place, reach: order, order });
    return { kind: 'unwritten', path, cause };
  }
};
