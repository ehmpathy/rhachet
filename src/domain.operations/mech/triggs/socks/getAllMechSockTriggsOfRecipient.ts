import type { ContextMechSock } from '@src/domain.objects/mech/ContextMechSock';
import type { MechSockRecipientRef } from '@src/domain.objects/mech/MechSockEventRecord';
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
): Promise<
  | { seen: Seen[]; unseen: MechTriggSighted[]; lack: null }
  | { seen: null; unseen: null; lack: 'no-recipient' | 'no-sock' }
> => {
  const { trigg, clone } = input.recipient;
  const { triggs, view } = await getAllMechTriggsSighted(
    context.places,
    context.cli,
  );
  const asLack = (lack: 'no-recipient' | 'no-sock') =>
    ({ seen: null, unseen: null, lack }) as const;
  const carriersOf = (role: RoleLinkRef) =>
    getAllMechCarriersOfRole({ role, view });
  const isOfClone = (role: RoleLinkRef): boolean =>
    clone !== null && carriersOf(role).clones.includes(clone);
  if (clone !== null && !view.clones.some(({ serial }) => serial === clone))
    return asLack('no-recipient');

  const own = triggs.filter(
    ({ installed, sight }) =>
      installed.trigg === trigg &&
      sight !== 'uncarried' &&
      (clone === null
        ? installed.carrier === 'tree'
        : isOfClone(installed.role)),
  );
  if (own.length === 0)
    return asLack(
      clone === null ||
        view.declared.some((one) => one.trigg === trigg && isOfClone(one.role))
        ? 'no-sock'
        : 'no-recipient',
    );

  // the tree may have lost the role since: a clone that has it yet runs its own events, and not the tree's
  const isSeen = (one: MechTriggSighted): one is Seen =>
    one.sight === 'seen' &&
    (clone !== null || carriersOf(one.installed.role).tree === 'carries');
  return {
    seen: own.filter(isSeen),
    unseen: own.filter((one) => !isSeen(one)),
    lack: null,
  };
};
