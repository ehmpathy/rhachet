import type { IsoQuant } from '@src/infra/quant/IsoQuant';

import type { MechBoxBreachKey } from './MechBudgetKey';
import type {
  MechBreachOfInvocation,
  MechBreachOfOrphan,
} from './MechInvocationRecord';
import type { MechLimit } from './MechLimit';

/**
 * .what = a key that a keeper's box broke, its invocation over or not
 * .why = a box is read after the fact, so each key has the one figure that the kernel still tells
 */
export type MechBreachOfBox = {
  'iron.ram.size': {
    kind: 'box';
    key: 'iron.ram.size';

    /** how many processes it ended: what they used is gone with them */
    killed: IsoQuant<'TASK'>;
    limit: MechLimit<'iron.ram.size'>;
  };
  'proc.depth': {
    kind: 'box';
    key: 'proc.depth';
    used: IsoQuant<'TASK'>;
    limit: MechLimit<'proc.depth'>;
  };
}[MechBoxBreachKey];

/**
 * .what = what a strike is for: a key of one invocation, a key of a keeper's box, or a process left
 */
export type MechBreach =
  | MechBreachOfInvocation
  | MechBreachOfBox
  | MechBreachOfOrphan;
