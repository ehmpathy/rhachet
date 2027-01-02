import { type IsoDuration, toMilliseconds } from 'iso-time';

import type { MechBoxLook } from '@src/domain.objects/mech/MechBoxLook';
import { asIsoDurationOfMs } from '@src/infra/time/asIsoDurationOfMs';

/**
 * .what = how long a keeper's box was slowed by its cpu rate, between the looks at it
 * .why = a server may be slowed all night with no invocation at work, and only its box can say so
 *
 * .note = each node counts from its own start, so each is by itself: its last figure less its first
 */
export const asBoxSlowed = (input: { looks: MechBoxLook[] }): IsoDuration => {
  const names = [...new Set(input.looks.flatMap(({ box }) => [box.node]))];
  const ms = names.reduce((sum, node) => {
    const spans = input.looks.flatMap(({ box }) => {
      const span = box.slowed.byBudget['iron.cpu.rate'];
      return box.node === node && span !== undefined
        ? [toMilliseconds(span)]
        : [];
    });
    if (spans.length === 0) return sum;

    // a loop, since a busy box has more looks than a call has room for arguments
    const [least, most] = spans.reduce<[number, number]>(
      ([lo, hi], one) => [Math.min(lo, one), Math.max(hi, one)],
      [Infinity, -Infinity],
    );
    return sum + most - least;
  }, 0);
  return asIsoDurationOfMs({ ms });
};
