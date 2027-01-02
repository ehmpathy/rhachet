import type {
  MechInvokedByWake,
  MechLedgerRecordHead,
} from './MechInvocationRecord';

/**
 * .what = ticks of a cron that invoked no skill, and why
 */
export interface MechCronTicksMissedRecord extends MechLedgerRecordHead {
  kind: 'ticks-missed';
  invoked: MechInvokedByWake<'cron'>;

  /** how many */
  missed: number;
  cause: 'last-invocation-alive' | 'no-wake';
}
