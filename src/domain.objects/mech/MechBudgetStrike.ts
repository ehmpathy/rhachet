import type { MechBreachOfBox } from './MechBreach';
import type {
  MechBreachOfInvocation,
  MechBreachOfOrphan,
  MechInvocationReport,
} from './MechInvocationRecord';
import type { MechStamp } from './MechStamp';

/**
 * .what = one breach that counts toward a quarantine: when, whose invocation it was, on which record,
 *   and the breach itself
 * .why = a message and a stop read strikes, never the ledger, which may be a GiB and drops its old days.
 *   so what they say of one is in it
 *
 * .note = its window goes by `occurredAt`. when it was read is in its ledger record
 */
export type MechBudgetStrike = MechStamp & {
  /** the slug of the ledger record it came from, so one invocation adds one strike, however often it is settled */
  record: string;
} & (
    | (MechBreachOfInvocation & {
        /** each other key that broke at the same moment: still one strike, and it names them all */
        also: MechBreachOfInvocation[];

        /** why it may have been slow, not stuck; null where it was refused, so it never began */
        slowed: MechInvocationReport['slowed'] | null;
      })
    | MechBreachOfBox
    | (MechBreachOfOrphan & {
        left: MechInvocationReport['cleanup']['left'];
      })
  );
