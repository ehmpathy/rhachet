import { DomainLiteral } from 'domain-objects';

import { RoleHookOnIntake } from './RoleHookOnIntake';
import { RoleHooksOnBrain } from './RoleHooksOnBrain';
import type { RoleHooksOnDispatch } from './RoleHooksOnDispatch';

/**
 * .what = container for all hook types a role can declare
 * .why = separates dispatch hooks (rhachet middleware) from brain hooks (brain events)
 *
 * .note = onDispatch: middleware over rhachet dispatch actions (interface with callbacks)
 * .note = onBrain: hooks applied to brain repl configs (domain literal with data)
 * .note = onIntake: consumers of a clone's human intake; each lands on Stop through the dispatcher, and
 *   sits beside `onBrain` since it is no brain event
 */
export interface RoleHooks {
  onDispatch?: RoleHooksOnDispatch;
  onBrain?: RoleHooksOnBrain;
  onIntake?: RoleHookOnIntake[];
}

export class RoleHooks extends DomainLiteral<RoleHooks> implements RoleHooks {
  // note: onDispatch is not in nested because it contains callback functions
  // and cannot be automatically hydrated as a DomainLiteral
  public static nested = {
    onBrain: RoleHooksOnBrain,
    onIntake: RoleHookOnIntake,
  };
}
