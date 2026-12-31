import type { ContextMechSock } from '@src/domain.objects/mech/ContextMechSock';
import type { MechQuarantineReach } from '@src/domain.objects/mech/MechQuarantineOrder';
import type { MechSockRecipientRef } from '@src/domain.objects/mech/MechSockEventRecord';
import { getAllMechQuarantineOrdersInReach } from '@src/domain.operations/mech/quarantine/getAllMechQuarantineOrdersInReach';

/**
 * .what = whom each quarantine reaches that keeps these skills from an event of this recipient, each once
 * .why = a `del` lifts one by its own reach alone: one of the grove, of every trigg, or of one clone is not lifted by
 *   the skill and the sock it was met on
 */
export const getAllMechSockQuarantineReaches = (
  input: { recipient: MechSockRecipientRef; skills: string[] },
  context: Pick<ContextMechSock, 'places'>,
): MechQuarantineReach[] => {
  const { trigg, clone } = input.recipient;
  const { tree, runtime } = context.places;
  const all = input.skills.flatMap((skill) =>
    getAllMechQuarantineOrdersInReach(
      { skill, trigg, clone },
      { tree: tree.tree, runtime },
    ).flatMap(({ reach, place }): MechQuarantineReach[] =>
      reach
        ? [{ ...reach, tree: place.kind === 'grove' ? null : tree.tree }]
        : [],
    ),
  );
  return all.filter(
    (one, at) =>
      all.findIndex(
        (peer) =>
          peer.skill === one.skill &&
          peer.trigg === one.trigg &&
          peer.tree === one.tree &&
          peer.clone === one.clone,
      ) === at,
  );
};
