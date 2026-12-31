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
  box: MechBoxUse | null;
  freed: MechFreed | null;
  overhead: MechOverhead | null;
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
