import { now } from 'iso-time';

import type { MechBoxLook } from '@src/domain.objects/mech/MechBoxLook';

import { getOneMechBoxUse } from './getOneMechBoxUse';

/**
 * .what = one look at a keeper's box, made now; null where its node isn't there
 * .why = a server goes on after the last invocation that saw it. so a report looks once more, and reads that
 *   look as it reads each one on record (F330)
 *
 * .note = it has the moment of its own read, never its caller's: a ledger may take seconds to read before it,
 *   and a rate is this cpu over this time
 */
export const getOneMechBoxLook = (input: {
  node: string;
}): MechBoxLook | null => {
  const box = getOneMechBoxUse(input);
  return box && { observedAt: now(), box };
};
