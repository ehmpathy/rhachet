import { MalfunctionError } from 'helpful-errors';

import type { BrainHookDispatchEvent } from '@src/domain.objects/BrainHookDispatchEvent';
import type { BrainHookMoment } from '@src/domain.objects/BrainHookMoment';

/**
 * .what = the hook moment a brain event reads back as, from the brain's own dispatch events
 * .why = a manifest rule names its brain event; the sync diffs in rhachet's own moments
 */
export const asBrainHookMomentOfBrainHookDispatchEvent = (input: {
  slug: string;
  events: BrainHookDispatchEvent[];
}): BrainHookMoment => {
  const found = input.events.find((event) => event.slug === input.slug);
  if (!found)
    throw new MalfunctionError(
      'the brain names no dispatch event of this slug',
      {
        slug: input.slug,
        slugs: input.events.flatMap((event) => [event.slug]),
      },
    );
  return found.moment;
};
