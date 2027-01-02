import { DomainEntity } from 'domain-objects';
import type { IsoTimeStamp } from 'iso-time';

import type { MechBudgetKey } from './MechBudgetKey';
import type {
  MechFullCause,
  MechInvocationCutCause,
  MechInvocationRefusedCause,
} from './MechInvocationOutcome';
import type { MechStamp } from './MechStamp';

/**
 * .what = why an event was left as it is at one trigg, `kept` or `failed`
 *
 * .note = first how its last invocation ended; then what kept it from any
 */
export type MechSockTriggCause =
  | `exit ${number}`
  | MechBudgetKey
  | MechInvocationCutCause
  | 'timedout'
  | 'lost'
  | MechInvocationRefusedCause
  | 'last-invocation-alive'
  | 'unseen'
  | 'no-recipient'
  | 'trigg-gone';

/**
 * .what = what one trigg has made of an event by now
 */
export interface MechSockEventAtTrigg {
  /** `kept`: owed to it. `served`: an invocation that had it ended well. `failed`: given up on, and told of */
  status: 'kept' | 'served' | 'failed';
  tries: number;

  /** null till a wake has had it, and once it is served */
  cause: MechSockTriggCause | null;

  /** the last invocation that had it, by slug: its record, and its words in the journal; null till one has */
  invocation: string | null;
}

/**
 * .what = an event that a sock was sent, and what each of its triggs has made of it
 * .why = `kept` is said to its sender once this is on disk, so from then on it is ours to serve (`[i018]`)
 */
export interface MechSockEventRecord {
  /** the sock's address, the same letters that an invocation on it has */
  trigg: `sock://${string}`;

  /** the clone it is for, by its full serial; null where it is for the tree */
  clone: string | null;
  exid: string;

  /** what happened, as its sender names it; null where the line names none, and no trigg here picks by kind */
  kind: string | null;

  /** the line as it was set, byte for byte */
  line: string;

  /** when it happened upstream, as the line itself says; null where its sender said none, for no one here can know */
  occurredAt: IsoTimeStamp | null;

  /** when it was set here. how long it has waited is by this one, and so is which is the oldest */
  observedAt: IsoTimeStamp;

  /** by `<trigg8>` */
  triggs: Record<string, MechSockEventAtTrigg>;

  /** someone chose to be told of it no more; null till then */
  dropped: MechStamp | null;
}
export class MechSockEventRecord
  extends DomainEntity<MechSockEventRecord>
  implements MechSockEventRecord
{
  public static unique = ['trigg', 'clone', 'exid'] as const;
}

/**
 * .what = whose events: a sock's, for the tree or for one clone
 */
export type MechSockRecipientRef = Pick<MechSockEventRecord, 'trigg' | 'clone'>;

/**
 * .what = the causes that a place which frees is the cure of
 */
export const MECH_SOCK_CAUSES_OF_ROOM = [
  'skill-full',
  'role-full',
  'repo-full',
] as const satisfies MechFullCause[];
