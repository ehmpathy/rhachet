import type {
  MechInvokedByEntry,
  MechLedgerRecordHead,
} from './MechInvocationRecord';

/**
 * .what = ticks of a cron that invoked no skill, and why
 */
export interface CronTicksMissedRecord extends MechLedgerRecordHead {
  kind: 'ticks-missed';
  invoked: MechInvokedByEntry<'cron'>;

  /** how many */
  missed: number;
  cause: 'last-invocation-alive' | 'no-wake';
}
