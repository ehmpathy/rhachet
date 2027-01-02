import { daoMechSockEvent } from '@src/access/daos/daoMechSockEvent';
import type { ContextMechSock } from '@src/domain.objects/mech/ContextMechSock';
import type { MechSockRecipientRef } from '@src/domain.objects/mech/MechSockEventRecord';

/**
 * .what = which events someone means: one by its name, or each that failed and that no one has dropped
 */
export type MechSockEventsPick =
  | { by: 'exid'; exid: string }
  | { by: 'status'; status: 'failed' };

/**
 * .what = that pick → the exids of one recipient's events, the oldest first
 *
 * .note = one that is named is given on as it is, there or not: whoever looks for it says so
 */
export const getAllMechSockExidsPicked = (
  input: { recipient: MechSockRecipientRef; pick: MechSockEventsPick },
  context: Pick<ContextMechSock, 'places'>,
): string[] => {
  const { recipient, pick } = input;
  if (pick.by === 'exid') return [pick.exid];
  return daoMechSockEvent.get
    .open({ tree: context.places.tree.tree, ...recipient })
    .events.filter(({ triggs }) =>
      Object.values(triggs).some(({ status }) => status === pick.status),
    )
    .sort((a, b) => Date.parse(a.observedAt) - Date.parse(b.observedAt))
    .flatMap(({ exid }) => [exid]);
};
