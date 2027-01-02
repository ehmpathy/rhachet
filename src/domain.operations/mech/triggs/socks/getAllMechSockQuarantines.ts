import type { ContextMechSock } from '@src/domain.objects/mech/ContextMechSock';
import type {
  MechQuarantineOrder,
  MechQuarantineReach,
} from '@src/domain.objects/mech/MechQuarantineOrder';
import type { MechSockRecipientRef } from '@src/domain.objects/mech/MechSockEventRecord';
import { getAllMechQuarantineOrdersInReach } from '@src/domain.operations/mech/quarantine/getAllMechQuarantineOrdersInReach';

/**
 * .what = a quarantine that keeps a skill from an event: whom it reaches, and what it says
 */
export interface MechSockQuarantine {
  reach: MechQuarantineReach;

  /** null where its marker can't be read, and it refuses all the same */
  order: MechQuarantineOrder | null;
}

/**
 * .what = each quarantine that keeps these skills from an event of this recipient, once
 * .why = a `del` lifts one by its own reach alone: one of the grove, of every trigg, or of one clone is not lifted by
 *   the skill and the sock it was met on. and one that a person set is their choice, so whoever is refused reads whose
 */
export const getAllMechSockQuarantines = (
  input: { recipient: MechSockRecipientRef; skills: string[] },
  context: Pick<ContextMechSock, 'places'>,
): MechSockQuarantine[] => {
  const { trigg, clone } = input.recipient;
  const { tree, runtime } = context.places;
  const all = input.skills.flatMap((skill) =>
    getAllMechQuarantineOrdersInReach(
      { skill, trigg, clone },
      { tree: tree.tree, runtime },
    ).flatMap(({ reach, place, order }): MechSockQuarantine[] =>
      reach
        ? [
            {
              reach: {
                skill: reach.skill,
                trigg: reach.trigg,
                clone: reach.clone,
                tree: place.kind === 'grove' ? null : tree.tree,
              },
              order,
            },
          ]
        : [],
    ),
  );
  return all.filter(
    (one, at) =>
      all.findIndex(
        (peer) =>
          peer.reach.skill === one.reach.skill &&
          peer.reach.trigg === one.reach.trigg &&
          peer.reach.tree === one.reach.tree &&
          peer.reach.clone === one.reach.clone,
      ) === at,
  );
};
