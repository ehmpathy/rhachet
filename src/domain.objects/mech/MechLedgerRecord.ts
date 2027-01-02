import type { MechCronTicksMissedRecord } from './MechCronTicksMissedRecord';
import type { MechInvocationRecord } from './MechInvocationRecord';
import type { MechKeeperStopRecord } from './MechKeeperStopRecord';
import type { MechQuarantineRecord } from './MechQuarantineRecord';
import type { MechSockEventRefusedRecord } from './MechSockEventRefusedRecord';
import type { MechUpkeepRecord } from './MechUpkeepRecord';

/**
 * .what = one line of this box's mech ledger, by its kind
 *
 * .note = a reader passes over a kind that a newer rhachet wrote
 */
export type MechLedgerRecord =
  | MechInvocationRecord
  | MechKeeperStopRecord
  | MechQuarantineRecord
  | MechUpkeepRecord
  | MechCronTicksMissedRecord
  | MechSockEventRefusedRecord;
