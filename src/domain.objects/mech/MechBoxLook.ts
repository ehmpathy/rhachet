import type { IsoTimeStamp } from 'iso-time';

import type { MechBoxUse } from './MechInvocationRecord';

/**
 * .what = one look at a keeper's box: off a record, or as a report is made
 * .why = all have one shape, so what is so now is read by the same code as what was on record (F330)
 */
export interface MechBoxLook {
  observedAt: IsoTimeStamp;
  box: MechBoxUse;
}
