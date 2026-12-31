import type { MechBudgetKey, MechFigureOf } from './MechBudgetKey';

/**
 * .what = the max of one key within a span
 */
export interface MechMaxOf<K extends MechBudgetKey> {
  seen: MechFigureOf<K>;

  /**
   * .what = where the true max may be above what was seen, what it was never past; null where `seen` is
   *   all that is known, or is exact
   */
  neverPast: MechFigureOf<K> | null;
}
