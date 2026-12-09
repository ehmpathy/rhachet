import type { BrainHooksAdapter } from '@src/domain.objects/BrainHooksAdapter';
import {
  CLAUDE_EVENT_AFTER_OF_BRAIN_HOOK_EVENT,
  CLAUDE_EVENT_OF_BRAIN_HOOK_EVENT,
  type HookDispatchEvent,
} from '@src/domain.objects/HookDispatchEvent';

import { HOOK_DISPATCH_EVENTS } from './constants';

type HookMoment = NonNullable<BrainHooksAdapter['hookMoments']>[number];

/**
 * .what = the four moments every adapter has always placed, for an adapter that names none
 */
const HOOK_MOMENTS_BASELINE: HookMoment[] = [
  { event: 'onBoot', when: 'before' },
  { event: 'onTool', when: 'before' },
  { event: 'onTalk', when: 'before' },
  { event: 'onStop', when: 'before' },
];

/**
 * .what = the dispatch event one moment lands on, or null where its event has no such moment
 */
const asHookDispatchEventOfMoment = (input: {
  moment: HookMoment;
}): HookDispatchEvent | null =>
  input.moment.when === 'after'
    ? CLAUDE_EVENT_AFTER_OF_BRAIN_HOOK_EVENT[input.moment.event]
    : CLAUDE_EVENT_OF_BRAIN_HOOK_EVENT[input.moment.event];

/**
 * .what = the dispatch events a brain's adapter can place, in `HOOK_DISPATCH_EVENTS` order
 * .why = the sync loads the adapter from the installed brain supplier; one published before an
 *   event existed would write that event's dispatcher under the wrong bucket, so a dispatcher is
 *   wired only where its adapter says it can land
 */
export const asHookDispatchEventsOfAdapter = (input: {
  adapter: Pick<BrainHooksAdapter, 'hookMoments'>;
}): HookDispatchEvent[] => {
  const moments = input.adapter.hookMoments ?? HOOK_MOMENTS_BASELINE;
  const placeable = new Set(
    moments.flatMap((moment) => asHookDispatchEventOfMoment({ moment }) ?? []),
  );
  return HOOK_DISPATCH_EVENTS.filter((event) => placeable.has(event));
};
