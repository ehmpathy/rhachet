import type { IsoTimeStamp } from 'iso-time';

import type { MechInvoker } from './MechInvocationRecord';

/**
 * .what = who did it, and when
 */
export interface MechStamp {
  occurredAt: IsoTimeStamp;
  by: MechInvoker;
}
