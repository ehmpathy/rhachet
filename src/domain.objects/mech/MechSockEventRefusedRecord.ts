import type {
  MechInvokedByWake,
  MechLedgerRecordHead,
} from './MechInvocationRecord';

/**
 * .what = an event that a sock turned away, or gave up, with no skill invoked
 */
export interface MechSockEventRefusedRecord extends MechLedgerRecordHead {
  kind: 'event-refused';
  trigg: `sock://${string}`;

  /** the trigg it was for; null where it got as far as none */
  invoked: Omit<MechInvokedByWake<'sock'>, 'trigg'> | null;
  cause:
    | 'no-sock'
    | 'no-exid'
    | 'no-body'
    | 'no-kind'
    | 'bad-time'
    | 'no-recipient'
    | 'trigg-gone'
    | 'too-large'
    | 'too-many'
    | 'sock-full';
}
