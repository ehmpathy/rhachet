import type {
  MechInvokedByEntry,
  MechLedgerRecordHead,
} from './MechInvocationRecord';

/**
 * .what = an event that a sock turned away, or gave up, with no skill invoked
 */
export interface SockEventRefusedRecord extends MechLedgerRecordHead {
  kind: 'event-refused';
  trigg: `sock://${string}`;

  /** the entry it was for; null where it got as far as none */
  invoked: Omit<MechInvokedByEntry<'sock'>, 'trigg'> | null;
  cause:
    | 'no-sock'
    | 'no-exid'
    | 'no-body'
    | 'no-kind'
    | 'bad-time'
    | 'no-recipient'
    | 'entry-gone'
    | 'too-large'
    | 'too-many'
    | 'sock-full';
}
