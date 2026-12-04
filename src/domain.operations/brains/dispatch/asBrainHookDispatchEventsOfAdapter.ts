import { BrainHookMoment } from '@src/domain.objects/BrainHookMoment';
import type { BrainHooksAdapter } from '@src/domain.objects/BrainHooksAdapter';

import { getAllBrainHookDispatchEventsOfAdapter } from './getAllBrainHookDispatchEventsOfAdapter';

/**
 * .what = the four moments every adapter has always placed, for an adapter that names none
 */
const BRAIN_HOOK_MOMENTS_BASELINE: BrainHookMoment[] = [
  new BrainHookMoment({ event: 'onBoot', when: 'before' }),
  new BrainHookMoment({ event: 'onTool', when: 'before' }),
  new BrainHookMoment({ event: 'onTalk', when: 'before' }),
  new BrainHookMoment({ event: 'onStop', when: 'before' }),
];

/**
 * .what = the slugs of the dispatch events a brain's adapter can place, in its declared order
 * .why = the sync loads the adapter from the installed brain supplier; one published before a
 *   moment existed would write that moment's dispatcher under the wrong bucket, so a dispatcher is
 *   wired only where its adapter says it can land
 */
export const asBrainHookDispatchEventsOfAdapter = (input: {
  adapter: Pick<BrainHooksAdapter, 'moments' | 'dispatchEvents'>;
}): string[] => {
  const moments = input.adapter.moments ?? BRAIN_HOOK_MOMENTS_BASELINE;
  return getAllBrainHookDispatchEventsOfAdapter({ adapter: input.adapter })
    .filter((event) =>
      moments.some(
        (moment) =>
          moment.event === event.moment.event &&
          moment.when === event.moment.when,
      ),
    )
    .flatMap((event) => [event.slug]);
};
