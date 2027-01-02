import type {
  MechLedgerRecordHead,
  MechOverhead,
} from './MechInvocationRecord';

/**
 * .what = work of rhachet's own that is for no one invocation, with what it used
 * .why = the watch must cost less than it saves (`[i014]`), so none of its work goes unseen
 */
export interface MechUpkeepRecord extends MechLedgerRecordHead {
  kind: 'upkeep';
  task: 'notices' | 'compile' | 'wake' | 'admit' | 'cures' | 'words' | 'slice';
  overhead: MechOverhead;
}
