import { daoMechSockEvent } from '@src/access/daos/daoMechSockEvent';
import type { MechSockEventRecord } from '@src/domain.objects/mech/MechSockEventRecord';
import { asMechSockAddress } from '@src/domain.operations/mech/triggs/socks/asMechSockAddress';
import {
  getAllMechUnitsInstalled,
  type MechUnitInstalled,
} from '@src/domain.operations/mech/triggs/units/getAllMechUnitsInstalled';

import { isMechSockEventOwed } from './isMechSockEventOwed';

/**
 * .what = each sock of a worktree that is installed and has an event yet to run, with the skills on it
 * .why = an ask starts a program. a sock that owes naught, or that no one is at, is never asked
 *
 * .note = one with failed events alone owes naught: those wait for a person
 */
export const getAllMechSocksOwed = (input: {
  tree: { tree: string; tree8: string };
}): {
  trigg: MechSockEventRecord['trigg'];
  triggs: MechUnitInstalled['triggs'];
}[] => {
  const { tree, tree8 } = input.tree;
  return getAllMechUnitsInstalled({ tree8 }).flatMap((unit) => {
    const trigg = asMechSockAddress({ address: unit.trigg });
    if (!trigg) return [];
    const isOwed = daoMechSockEvent.get
      .recipientsOpen({ tree, trigg })
      .some((recipient) =>
        daoMechSockEvent.get
          .open({ tree, ...recipient })
          .events.some((event) => isMechSockEventOwed({ event })),
      );
    return isOwed ? [{ trigg, triggs: unit.triggs }] : [];
  });
};
