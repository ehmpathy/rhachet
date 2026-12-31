import {
  daoMechQuarantineOrder,
  type MechQuarantineMarker,
} from '@src/access/daos/daoMechQuarantineOrder';
import type { MechQuarantinePlace } from '@src/access/daos/daoMechQuarantineOrder/asMechQuarantineOrderPath';

/**
 * .what = each quarantine that refuses one invocation, the narrowest first: of its skill or all, its trigg or
 *   all, its clone or all, in this worktree and in the grove
 * .why = the gate asks this in rust, before each start. a box with no gate refuses by the same files, and so
 *   does whoever has to say why
 *
 * .note = `marker.rs` looks in the same order, and one test judges the two
 * .note = one that waits in ram for its disk binds as well (`[i009]`)
 */
export const getAllMechQuarantineOrdersInReach = (
  input: { skill: string; trigg: string; clone: string | null },
  context: { tree: string; runtime: string | null },
): MechQuarantineMarker[] => {
  const { tree, runtime } = context;
  const places: MechQuarantinePlace[] = [
    { kind: 'tree', tree },
    { kind: 'grove' },
    ...(runtime === null ? [] : [{ kind: 'unwritten' as const, runtime }]),
  ];
  const clones = input.clone === null ? [null] : [input.clone, null];
  const found: MechQuarantineMarker[] = [];
  for (const skill of [input.skill, null])
    for (const trigg of [input.trigg, null])
      for (const clone of clones)
        for (const place of places) {
          const reach = { skill, trigg, clone };
          const marker = daoMechQuarantineOrder.get.one({ place, reach });
          if (marker) found.push(marker);
        }
  return found;
};
