import { DomainEntity } from 'domain-objects';
import type { IsoDuration, IsoTimeStamp } from 'iso-time';

/**
 * .what = how often a limit was met, by whose limit it was, since each of those nodes was made
 */
export interface MechKeeperLimitsMet {
  /** the box's own */
  own: number;

  /** the sum of its role, and of its repo */
  role: number;
  repo: number;

  /** one inside the box, which an engine set on a process of its own */
  below: number;
}

/**
 * .what = what was last known of a keeper's box: who filled it, and how much of what broke in it was read
 * .why = a box goes on with no one of ours beside it. so what is found in it later is told apart, by this, from
 *   what was found before, and lands on the trigg that filled it
 */
export interface MechKeeperBox {
  /** the keeper, by its address */
  skill: string;

  /** which node it was: this boot of the box, and the kernel's own number for it. one made again has another */
  boot: string;
  node: number;

  /** when it was filled, by which trigg, and for which clone; a clone is null where a person did */
  since: IsoTimeStamp;
  trigg: string;
  clone: string | null;

  /** when it was last read, and how many processes the kernel had ended in it by then */
  readAt: IsoTimeStamp;
  killed: number;

  /** when the last breach that was read began; null where none was */
  breachAt: IsoTimeStamp | null;

  /** how often each limit was met, by the last read */
  met: MechKeeperLimitsMet;

  /**
   * the cpu time its node had used before it was filled: a node outlives what was in it, and counts on. null
   * where that is not known, as of a node made since
   */
  cpuBefore: IsoDuration | null;
}
export class MechKeeperBox
  extends DomainEntity<MechKeeperBox>
  implements MechKeeperBox
{
  public static unique = ['skill'] as const;
}
