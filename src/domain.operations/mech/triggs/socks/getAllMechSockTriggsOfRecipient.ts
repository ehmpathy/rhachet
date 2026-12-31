import type { ContextMechSock } from '@src/domain.objects/mech/ContextMechSock';
import type { MechSockRecipientRef } from '@src/domain.objects/mech/MechSockEventRecord';
import type { MechTriggDeclared } from '@src/domain.objects/mech/MechTriggDeclared';
import type { RoleLinkRef } from '@src/domain.objects/RoleLinkRef';
import { getAllMechCarriersOfRole } from '@src/domain.operations/mech/triggs/getAllMechCarriersOfRole';
import {
  getAllMechTriggsSighted,
  type MechTriggSighted,
} from '@src/domain.operations/mech/triggs/getAllMechTriggsSighted';

type Seen = Extract<MechTriggSighted, { sight: 'seen' }>;

/**
 * .what = the triggs of one sock that a recipient's events may go to, by whether each can be asked now
 * .why = a sock is one for the whole worktree, and has the triggs of clones and of the tree itself on it. an event
 *   is for one of these alone (F270)
 *
 * .note = `no-recipient`: that clone isn't alive, or no role of it reads this sock. `no-sock`: naught is installed that
 *   has this recipient, though it may be soon
 */
export const getAllMechSockTriggsOfRecipient = async (
  input: { recipient: MechSockRecipientRef },
  context: ContextMechSock,
): Promise<{
  seen: Seen[];
  unseen: MechTriggSighted[];

  /** each that a role of this recipient declares, and that no unit was seen to be */
  uninstalled: MechTriggDeclared[];

  /** why it has none; null where it has any */
  lack: 'no-recipient' | 'no-sock' | null;
}> => {
  const { trigg, clone } = input.recipient;
  const { triggs, view } = await getAllMechTriggsSighted(
    context.places,
    context.cli,
  );
  if (clone !== null && !view.clones.some(({ serial }) => serial === clone))
    return { seen: [], unseen: [], uninstalled: [], lack: 'no-recipient' };
  const isOfRecipient = (role: RoleLinkRef): boolean => {
    const { tree, clones } = getAllMechCarriersOfRole({ role, view });
    return clone === null ? tree === 'carries' : clones.includes(clone);
  };

  // the tree may have lost the role since: a clone that has it yet runs its own events, and not the tree's
  const own = triggs.filter(
    ({ installed, sight }) =>
      installed.trigg === trigg &&
      sight !== 'uncarried' &&
      (clone === null
        ? installed.carrier === 'tree'
        : isOfRecipient(installed.role)),
  );
  const isSeen = (one: MechTriggSighted): one is Seen =>
    one.sight === 'seen' && isOfRecipient(one.installed.role);
  const seen = own.filter(isSeen);
  const uninstalled = view.declared.filter(
    (one) =>
      one.trigg === trigg &&
      isOfRecipient(one.role) &&
      !seen.some(({ declared }) => declared === one),
  );
  const isSoon = clone === null || uninstalled.length > 0;
  return {
    seen,
    unseen: own.filter((one) => !isSeen(one)),
    uninstalled,
    lack: own.length > 0 ? null : isSoon ? 'no-sock' : 'no-recipient',
  };
};
