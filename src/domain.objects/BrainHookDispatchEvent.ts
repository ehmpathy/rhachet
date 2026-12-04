import { DomainLiteral } from 'domain-objects';

import { BrainHookMoment } from './BrainHookMoment';

/**
 * .what = the file name of the hook dispatch manifest, in each actor's brain dir
 * .why = dispatch writes it and the `roles mech` verbs read it; a shared name keeps either
 *   domain out of the other's internals
 */
export const BRAIN_HOOK_DISPATCH_MANIFEST_NAME = 'hooks.dispatch.manifest';

/**
 * .what = one event a brain fires that a hook dispatcher can wire on, in the brain's own word
 * .why = the dispatcher runs once per brain event; the brain supplier names its events, the
 *   moment each one carries, and the payload key its matcher reads, so rhachet names none
 *
 * .note = `slug` is the brain's own event name (`PreToolUse` for claude code), as its settings
 *   and its hook payload spell it
 * .note = `moment` is the rhachet hook event and when it fires; one moment lands on one slug
 * .note = `matcherKey` is the payload key a rule's matcher reads (`tool_name`), or null where
 *   the brain applies no matcher, so every rule of the event runs
 */
export interface BrainHookDispatchEvent {
  slug: string;
  moment: BrainHookMoment;
  matcherKey: string | null;
}

export class BrainHookDispatchEvent
  extends DomainLiteral<BrainHookDispatchEvent>
  implements BrainHookDispatchEvent
{
  public static nested = { moment: BrainHookMoment };
}
