import { DomainLiteral } from 'domain-objects';
import type { IsoTimeStamp } from 'iso-time';

import { BrainAuthAccount } from './BrainAuthAccount';
import { BrainAuthUsageGift } from './BrainAuthUsageGift';
import { BrainAuthUsageScope } from './BrainAuthUsageScope';
import { BrainAuthUsageWindow } from './BrainAuthUsageWindow';

/**
 * .what = the usage read of one parked brain account: its windows, gifts, scopes, and read status
 * .why = `brains auth get` renders one of these per account, and the pool rotation (#575) picks
 *   the soonest reset with headroom from them
 */
export interface BrainAuthUsage {
  /**
   * .what = the email the account is parked under (the keyrack reach)
   * .why = always known, even when the token opens naught, so every row of `get` names its account
   */
  email: string;

  /**
   * .what = the account as its record names it (the profile read at `set`)
   * .note = null where the record is absent: an account parked by an older rhachet
   */
  account: BrainAuthAccount | null;

  /**
   * .what = the plan the provider named at `set`, e.g. `claude_max`
   */
  plan: string | null;

  /**
   * .what = how the read went
   * .note
   *   - read         = the windows below are current
   *   - lapsed       = the token's lapse date has passed, per its record; no call was made
   *   - revoked      = the provider refused the token (401); a fresh `set` is owed
   *   - absent       = the keyrack no longer holds the token; no call was made, the provider is
   *                    not judged, and a fresh `set` parks one again
   *   - lacks-scope  = the token opens the account but cannot read usage (403, no `user:profile`)
   *   - rate-limited = the provider asked to wait; the account is not revoked
   *   - unreadable   = server or network fault; a retry may help
   *   - locked       = the keyrack holds the token but will not open it (locked, or its firewall)
   */
  status:
    | 'read'
    | 'lapsed'
    | 'revoked'
    | 'absent'
    | 'lacks-scope'
    | 'rate-limited'
    | 'unreadable'
    | 'locked';

  /**
   * .what = the http status the provider returned to the usage read
   * .why = case=9 [t4] — when no account reads, the failure names what the provider answered, so a
   *   human can tell an outage (5xx) from a throttle (429) from a refusal
   * .note = null where no call was made (lapsed, locked, no token parked) or the call never got a reply
   *   (timeout, dns, reset)
   */
  readHttpStatus: number | null;

  /**
   * .what = why the read was unreadable: a `drift` of the reply's shape (its reason and the keys it
   *   held), or a `network` fault (what the network said, e.g. `TimeoutError: …`)
   * .why = a shape drift needs a defect report and an outage needs a retry; the two must read apart
   * .note = null unless the status is `unreadable` and the cause was caught
   */
  readFault: { kind: 'drift' | 'network'; detail: string } | null;

  /**
   * .what = the windows the plan has, e.g. session and week
   * .note = empty unless status is `read`; a plan with no such window omits it
   */
  windows: BrainAuthUsageWindow[];

  /**
   * .what = the resets the provider holds for this account, grouped
   * .note = empty unless status is `read`, or where the provider holds none
   * .note = null where the account was read but its reset fields were not readable: unknown,
   *   which must never render as none
   */
  gifts: BrainAuthUsageGift[] | null;

  /**
   * .what = whether the provider offers a session reset now
   */
  sessionResetNow: boolean;

  /**
   * .what = every scope whose holder holds this account
   * .note = empty for an account at no scope: it is parked only
   */
  scopes: BrainAuthUsageScope[];

  /**
   * .what = when the account's token lapses, from its record
   * .note = null where the record is absent
   */
  tokenLapsesAt: IsoTimeStamp | null;

  /**
   * .what = the week window from the last read that answered, when this read did not
   * .why = case=11 [t0] — a token that cannot be read must not hide its week, the fact a human needs
   *   to decide whether to re-`set` it
   * .note = null when this read answered, or no read ever did
   */
  weekStale: { window: BrainAuthUsageWindow; readAt: IsoTimeStamp } | null;
}

export class BrainAuthUsage
  extends DomainLiteral<BrainAuthUsage>
  implements BrainAuthUsage
{
  public static nested = {
    account: BrainAuthAccount,
    windows: BrainAuthUsageWindow,
    gifts: BrainAuthUsageGift,
    scopes: BrainAuthUsageScope,
  };
}
