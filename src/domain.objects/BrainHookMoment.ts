import { DomainLiteral } from 'domain-objects';

import type { BrainHookEvent } from './BrainHookEvent';

/**
 * .what = one moment a brain hook can fire at: a rhachet hook event, before or after it
 * .why = an adapter names the moments it can place, so the sync wires a dispatcher only where
 *   the brain can land one
 *
 * .note = `before` is the moment of a hook with no `filter.when`
 */
export interface BrainHookMoment {
  event: BrainHookEvent;
  when: 'before' | 'after';
}

export class BrainHookMoment
  extends DomainLiteral<BrainHookMoment>
  implements BrainHookMoment {}
