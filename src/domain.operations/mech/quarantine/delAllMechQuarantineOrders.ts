import type { IsoTimeStamp } from 'iso-time';

import type { MechInvoker } from '@src/domain.objects/mech/MechInvocationRecord';

import type { MechQuarantineFound } from './getAllMechQuarantineOrdersPicked';
import { setMechQuarantineLifted } from './setMechQuarantineLifted';

/**
 * .what = lift each of some quarantines, one by one
 *
 * .note = it lifts whatever is there, by strikes or by hand, and one that can't be read too
 * .note = twice is once: one that a peer lifted meanwhile isn't among the `lifted`
 */
export const delAllMechQuarantineOrders = async (input: {
  found: MechQuarantineFound[];
  by: MechInvoker;
  now: IsoTimeStamp;
}): Promise<{
  lifted: MechQuarantineFound[];

  /** what the ledger's disk said, where it would not take a record */
  lost: string | null;

  /** what systemd did not do for the box of a keeper among them, in words */
  faults: string[];
}> => {
  const { found, by, now } = input;

  // .note = deliberate mutation: each is lifted in turn, and what came of it is added up here
  const lifted: MechQuarantineFound[] = [];
  const faults: string[] = [];
  let lost: string | null = null;
  for (const one of found) {
    const done = await setMechQuarantineLifted({ found: one, by, now });
    if (done.act === 'gone') continue;
    lifted.push(one);
    faults.push(...done.keepers.faults);
    lost = lost ?? done.lost;
  }
  return { lifted, lost, faults };
};
