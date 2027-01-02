import type { IsoDuration } from 'iso-time';

import type { IsoQuant } from '@src/infra/quant/IsoQuant';

import type { MechOverhead } from './MechInvocationRecord';
import type { MechUpkeepRecord } from './MechUpkeepRecord';

/**
 * .what = what the watch used over a span, and what it stopped
 * .why = a watch that burns more than it recovers must show in its own report (F339)
 */
export interface MechWatchCost {
  /** the cpu of all its records added up, and the most ram any one had; null where no record has any */
  spent: MechOverhead | null;

  /** `spent.time.cpu` of all the cpu this box had over the span, from 0 to 1 */
  boxShare: number;

  /** the same cpu, by whose record it is on */
  shares: {
    /** records the gate wrote alone */
    clean: MechWatchShare;

    /** records a settler wrote: a strike, an invocation ended, or a hook that ran with no gate */
    settled: MechWatchShare;

    /** per task of rhachet's own; one that never ran in the span isn't there */
    upkeep: Partial<Record<MechUpkeepRecord['task'], MechWatchShare>>;
  };

  /** the invocations it ended, by what they had in use at that moment, added up; null for none */
  ended: {
    count: number;
    iron: {
      cpu: { rate: IsoQuant<'CORE'> };
      ram: { size: IsoQuant<'B'> };
    };
    proc: { depth: IsoQuant<'TASK'> };
  } | null;

  /** the calls that a quarantine turned away */
  refused: number;

  /**
   * .what = how long what it ended would have taken to burn `spent.time.cpu` again, had it gone on as it
   *   was; null where it ended none
   */
  payback: IsoDuration | null;
}

/**
 * .what = the part of that cost that one kind of record had
 */
export interface MechWatchShare {
  count: number;
  time: { cpu: IsoDuration };
}
