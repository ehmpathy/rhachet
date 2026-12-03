import { DomainLiteral } from 'domain-objects';
import type { IsoTimeStamp } from 'iso-time';

/**
 * .what = resets the provider holds for an account, grouped by what they clear, when they are
 *   usable, and when they expire
 * .why = case=2 — a saved reset is spendable headroom the human must see before it expires unspent
 */
export interface BrainAuthUsageGift {
  /**
   * .what = what a reset clears
   * .note
   *   - full    = it clears the week window (🎁)
   *   - partial = it clears a narrower pool only, e.g. one model's overage (🎀)
   */
  kind: 'full' | 'partial';

  /**
   * .what = how many resets are left in this group
   */
  count: number;

  /**
   * .what = when a reset of this group may be spent
   * .note
   *   - now      = spendable at once
   *   - at-limit = spendable only once the window it clears is full
   *   - later    = held, but not spendable now (paused, or not yet open)
   */
  usable: 'now' | 'at-limit' | 'later';

  /**
   * .what = when the resets of this group expire unspent
   * .note = null where the provider gave no end
   */
  endsAt: IsoTimeStamp | null;
}

export class BrainAuthUsageGift
  extends DomainLiteral<BrainAuthUsageGift>
  implements BrainAuthUsageGift {}
