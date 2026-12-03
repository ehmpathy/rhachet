import { DomainLiteral } from 'domain-objects';
import type { IsoTimeStamp } from 'iso-time';

import { BrainAuthAccount } from './BrainAuthAccount';
import type { BrainAuthUsageWindow } from './BrainAuthUsageWindow';

/**
 * .what = what rhachet knows of a parked account apart from its token: who it is, when its token
 *   lapses, and its last answered week
 * .why = `get` shows the lapse date and keeps a stale week for a dead account (F30); the keyrack
 *   holds only the secret, so the facts beside it live here
 * .note = holds no secret; one file per account under `~/.rhachet/storage/brains.auth/<brain>/accounts/`
 */
export interface BrainAuthAccountRecord {
  /**
   * .what = the account, as the profile read with its token named it at `set`
   */
  account: BrainAuthAccount;

  /**
   * .what = the plan the profile named, e.g. `claude_max`
   * .note = null where the profile reply carried none
   */
  plan: string | null;

  /**
   * .what = when the parked token lapses, from the mint reply's lifetime
   */
  lapsesAt: IsoTimeStamp;

  /**
   * .what = the week window from the last read that answered, and when it was read
   * .why = a lapsed, revoked, or unreadable account keeps its week row, tagged stale (F30)
   * .note = null until a `get` has read the account once
   */
  weekLast: { window: BrainAuthUsageWindow; readAt: IsoTimeStamp } | null;
}

export class BrainAuthAccountRecord
  extends DomainLiteral<BrainAuthAccountRecord>
  implements BrainAuthAccountRecord
{
  public static nested = { account: BrainAuthAccount };
}
