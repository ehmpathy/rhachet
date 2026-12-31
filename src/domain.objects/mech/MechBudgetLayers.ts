import { DomainLiteral } from 'domain-objects';

import type { MechBudget } from './MechBudget';

/**
 * .what = a role's or a repo's budget over all its mechs
 * .why = `sum` limits all of them together; `per` limits each invocation, by a default where it
 *   has no value of its own, and by a maximum it can't go past
 */
export interface MechBudgetLayers {
  sum: MechBudget;
  per: {
    default: MechBudget;
    maximum: MechBudget;
  };
}
export class MechBudgetLayers
  extends DomainLiteral<MechBudgetLayers>
  implements MechBudgetLayers {}
