import { DomainLiteral } from 'domain-objects';
import type { IsoDuration } from 'iso-time';

import type { IsoQuant } from '@src/infra/quant/IsoQuant';

/**
 * .what = the limits on one invocation, in three groups
 * .why = a key with no value has no limit, so each key may be null
 *
 * .note = what each key measures, and how it answers, is in `MECH_BUDGET_KEYS`
 */
export interface MechBudget {
  time: {
    wall: IsoDuration | null;
    cpu: IsoDuration | null;
  };
  iron: {
    cpu: {
      rate: IsoQuant<'CORE'> | null;
    };
    ram: {
      size: IsoQuant<'B'> | null;
    };
    disk: {
      size: IsoQuant<'B'> | null;
      rate: IsoQuant<'B/s'> | null;
    };
  };
  proc: {
    width: IsoQuant<'TASK'> | null;
    depth: IsoQuant<'TASK'> | null;
  };

  /**
   * .what = why a key of it is as it is; null where no one said
   */
  reason: string | null;
}
export class MechBudget
  extends DomainLiteral<MechBudget>
  implements MechBudget {}
