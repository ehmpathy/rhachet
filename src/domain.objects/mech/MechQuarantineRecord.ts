import type { MechInvoker, MechLedgerRecordHead } from './MechInvocationRecord';
import type { MechQuarantineReach } from './MechQuarantineOrder';

/**
 * .what = a quarantine that was set, or lifted, and by whom
 *
 * .note = `struck`: its strikes set it, and `by` is whose invocation had the last of them
 */
export interface MechQuarantineRecord extends MechLedgerRecordHead {
  kind: 'quarantine';
  act: 'struck' | 'set' | 'lifted';
  order: MechQuarantineReach;
  by: MechInvoker;
}
