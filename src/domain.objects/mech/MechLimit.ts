import type {
  MechBudgetFrom,
  MechBudgetKey,
  MechFigureOf,
} from './MechBudgetKey';

/**
 * .what = the value of one key that binds, and the layer it came from
 * .why = a message that names a limit has to say where it was set, or no one could change it
 */
export interface MechLimit<K extends MechBudgetKey> {
  value: MechFigureOf<K>;
  from: MechBudgetFrom;
}
