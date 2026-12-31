import type { MechBreachOfBox } from './MechBreach';
import type { MechLossCause, MechSumSpentCause } from './MechInvocationOutcome';
import type {
  MechBoxUse,
  MechFreed,
  MechInvoked,
  MechLedgerRecordHead,
  MechOverhead,
} from './MechInvocationRecord';

/**
 * .what = what a keeper kept up, ended by no invocation of its own
 */
export type MechKeeperStopRecord = MechLedgerRecordHead & {
  kind: 'keeper-stop';

  /** its own name, and the same however often it is read */
  slug: string;

  /** the keeper, and the trigg that filled its box */
  invoked: Pick<MechInvoked, 'skill' | 'trigg'>;

  /** how full its box was as this was written; null where the box is gone by then */
  box: MechBoxUse | null;

  /** what its end gave back; null where it was not ended for its `proc.depth`, since the rest is known to no one */
  freed: MechFreed | null;
  overhead: MechOverhead;
} & (
    | {
        /** its box broke a key, so the keeper is struck */
        strike: MechBreachOfBox;
      }
    | {
        /** a full sum, or a full host: no fault of the keeper's */
        cause: MechSumSpentCause | MechLossCause;
      }
  );
