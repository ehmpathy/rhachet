import type { MechInvoker, MechLedgerRecordHead } from './MechInvocationRecord';
import type { MechQuarantineReach } from './MechQuarantineOrder';

/**
 * .what = a quarantine that was set, or lifted, and by whom
 */
export interface MechQuarantineRecord extends MechLedgerRecordHead {
  kind: 'quarantine';
  act: 'set' | 'lifted';
  order: MechQuarantineReach;
  by: MechInvoker;
}
