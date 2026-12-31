import type { CronTicksMissedRecord } from './CronTicksMissedRecord';
import type { MechInvocationRecord } from './MechInvocationRecord';
import type { MechKeeperStopRecord } from './MechKeeperStopRecord';
import type { MechQuarantineRecord } from './MechQuarantineRecord';
import type { MechUpkeepRecord } from './MechUpkeepRecord';
import type { SockEventRefusedRecord } from './SockEventRefusedRecord';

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
  | CronTicksMissedRecord
  | SockEventRefusedRecord;
