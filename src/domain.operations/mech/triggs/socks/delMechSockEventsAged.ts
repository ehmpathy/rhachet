import { toMilliseconds, toMillisecondsSinceEpoch } from 'iso-time';

import { daoMechSockEvent } from '@src/access/daos/daoMechSockEvent';
import type { ContextMechSock } from '@src/domain.objects/mech/ContextMechSock';
import { MECH_BUILTIN_LIMITS } from '@src/domain.objects/mech/MECH_BUILTIN_LIMITS';
import type { MechSockRecipientRef } from '@src/domain.objects/mech/MechSockEventRecord';
import { delFileSync } from '@src/infra/filesystem/delFileSync';
import { asQuantCount } from '@src/infra/quant/asQuantCount';

import { withMechSockRecipientLock } from './withMechSockRecipientLock';

/**
 * .what = let go of events that are done: each past its age, and then the oldest, till the rest are within the size
 * .why = one that was served stays for a while, so that a second send of it is a `repeat`. it may not heap up
 *
 * .note = one that isn't done never goes by its age or its size (`[i018]`)
 */
export const delMechSockEventsAged = async (
  input: { recipient: MechSockRecipientRef },
  context: ContextMechSock,
): Promise<{ count: number }> => {
  const { recipient } = input;
  const { tree, runtime } = context.places;
  const { sockLedgerAge, sockLedgerSize } = MECH_BUILTIN_LIMITS.socks;
  const getAllAged = (): string[] => {
    const oldestMs =
      toMillisecondsSinceEpoch(context.getNow()) -
      toMilliseconds(sockLedgerAge);
    let left = asQuantCount({ quant: sockLedgerSize });
    return daoMechSockEvent.get
      .files({ tree: tree.tree, ...recipient })
      .filter(({ status }) => status === 'done')
      .flatMap((file) => [
        { ...file, writtenMs: toMillisecondsSinceEpoch(file.writtenAt) },
      ])
      .sort((a, b) => b.writtenMs - a.writtenMs)
      .flatMap(({ path, bytes, writtenMs }) => {
        left -= bytes;
        return left < 0 || writtenMs < oldestMs ? [path] : [];
      });
  };

  // a look with no lock first: most of the time there is none
  if (getAllAged().length === 0) return { count: 0 };
  return withMechSockRecipientLock({ recipient, runtime }, async () => {
    const aged = getAllAged();
    for (const path of aged) delFileSync({ path });
    return { count: aged.length };
  });
};
