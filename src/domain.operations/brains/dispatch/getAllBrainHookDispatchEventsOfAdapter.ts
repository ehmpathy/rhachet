import { CLAUDE_CODE_BRAIN_HOOK_DISPATCH_EVENTS } from '@src/_topublish/rhachet-brains-anthropic/src/hooks/dispatchEvents';
import type { BrainHookDispatchEvent } from '@src/domain.objects/BrainHookDispatchEvent';
import type { BrainHooksAdapter } from '@src/domain.objects/BrainHooksAdapter';

/**
 * .what = every event a brain's hook dispatcher can name, in the brain's own words
 * .why = the brain supplier owns its event names; the dispatch reads them from its adapter, so
 *   rhachet core names no brain's event
 *
 * .note = the whole vocabulary, wired or not: a manifest rule reads back by its event even where
 *   the adapter cannot place it. `asBrainHookDispatchEventsOfAdapter` narrows to what it can place
 * .note = an adapter that names none falls back to the claude code events the in-repo supplier
 *   declares (`_topublish/rhachet-brains-anthropic`): only claude code has a dispatcher, and the
 *   published supplier predates the field. the fallback retires once it declares them
 */
export const getAllBrainHookDispatchEventsOfAdapter = (input: {
  adapter: Pick<BrainHooksAdapter, 'dispatchEvents'>;
}): BrainHookDispatchEvent[] =>
  input.adapter.dispatchEvents ?? CLAUDE_CODE_BRAIN_HOOK_DISPATCH_EVENTS;
