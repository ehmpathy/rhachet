import type { IsoTimeStamp } from 'iso-time';

import type { MechBoxLook } from '@src/domain.objects/mech/MechBoxLook';

import { getOneMechBoxUse } from './getOneMechBoxUse';

/**
 * .what = one look at a keeper's box, made now; null where its node isn't there
 * .why = a server goes on after the last invocation that saw it. so a report looks once more, and reads that
 *   look as it reads each one on record (F330)
 */
export const getOneMechBoxLook = (input: {
  node: string;
  now: IsoTimeStamp;
}): MechBoxLook | null => {
  const box = getOneMechBoxUse(input);
  return box && { observedAt: input.now, box };
};
