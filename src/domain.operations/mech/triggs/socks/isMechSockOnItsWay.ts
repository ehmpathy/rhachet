import type { ContextMechSock } from '@src/domain.objects/mech/ContextMechSock';
import { MECH_BUILTIN_LIMITS } from '@src/domain.objects/mech/MECH_BUILTIN_LIMITS';
import type { MechSockRecipientRef } from '@src/domain.objects/mech/MechSockEventRecord';
import { getAllMechsOfRepo } from '@src/domain.operations/mech/budget/getAllMechsOfRepo';
import { getAllMechCarriersOfRole } from '@src/domain.operations/mech/triggs/getAllMechCarriersOfRole';
import { getOneMechTriggsView } from '@src/domain.operations/mech/triggs/getOneMechTriggsView';
import { getOneSystemdUserReach } from '@src/infra/systemd/getOneSystemdUserReach';

/**
 * .what = no sock is here for a recipient, but will one be in a moment?
 * .why = an enroll gives a clone's address back before that clone's units are up, so whoever sends at once would
 *   be told that there is none (F203)
 *
 * .note = so where a role of that recipient declares it, no init was told to leave socks out, and this box has a
 *   systemd to wake it
 */
export const isMechSockOnItsWay = async (
  input: { recipient: MechSockRecipientRef },
  context: ContextMechSock & { path: string },
): Promise<boolean> => {
  const { trigg, clone } = input.recipient;
  const { cli, places } = context;
  if (places.runtime === null) return false;
  const mechs = await getAllMechsOfRepo({}, cli);
  const view = await getOneMechTriggsView({ mechs }, cli);
  if (view.leftOut.includes('sock')) return false;
  const isDeclared = view.declared.some((one) => {
    if (one.trigg !== trigg) return false;
    const { tree, clones } = getAllMechCarriersOfRole({ role: one.role, view });
    return clone === null ? tree === 'carries' : clones.includes(clone);
  });
  if (!isDeclared) return false;
  const reach = await getOneSystemdUserReach({
    path: context.path,
    wait: MECH_BUILTIN_LIMITS.box.unitWait,
  });
  return reach.word !== 'none';
};
